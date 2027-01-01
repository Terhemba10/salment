"use client";
// Turns a chosen file or a recording into something small enough to send to the agent.
import { MAX_FILE_BYTES, MAX_RECORD_SECONDS, MAX_TEXT_BYTES } from "./attachment-rules";

export type Attachment = { name: string; mimeType: string; data: string };

function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("That file could not be read."));
    reader.readAsDataURL(blob);
  });
}

async function shrinkImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That picture could not be opened. Please use a JPG, PNG or WebP image.");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // transparent areas would turn black in JPEG
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("That picture could not be prepared.");
  return blob;
}

export async function fromFile(file: File): Promise<Attachment> {
  const name = file.name.slice(-80);
  if (file.type.startsWith("image/")) {
    const blob = await shrinkImage(file);
    if (blob.size > MAX_FILE_BYTES) throw new Error("That picture is too large.");
    return { name, mimeType: "image/jpeg", data: await base64(blob) };
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
    if (file.size > MAX_FILE_BYTES) throw new Error("PDF files can be up to 2.5 MB.");
    return { name, mimeType: "application/pdf", data: await base64(file) };
  }
  if (file.type.startsWith("text/") || /\.(txt|csv|md)$/i.test(name)) {
    if (file.size > MAX_TEXT_BYTES) throw new Error("Text and CSV files can be up to 100 KB.");
    return { name, mimeType: "text/plain", data: await base64(file) };
  }
  throw new Error("Please attach a picture, PDF, text or CSV file. Save Word or older Excel files as PDF, CSV or .xlsx first.");
}

/** Gemini reads WAV, but browsers record other formats, so convert to 16 kHz mono WAV. */
async function toWav(recording: Blob): Promise<Blob> {
  const context = new AudioContext();
  try {
    const source = await context.decodeAudioData(await recording.arrayBuffer());
    const rate = 16_000;
    const length = Math.max(1, Math.floor(Math.min(source.duration, MAX_RECORD_SECONDS) * rate));
    const offline = new OfflineAudioContext(1, length, rate);
    const node = offline.createBufferSource();
    node.buffer = source;
    node.connect(offline.destination);
    node.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const write = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    write(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    write(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    write(36, "data");
    view.setUint32(40, samples.length * 2, true);
    samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
    return new Blob([view], { type: "audio/wav" });
  } finally {
    void context.close();
  }
}

export async function fromRecording(recording: Blob): Promise<Attachment> {
  try {
    return { name: "Voice note", mimeType: "audio/wav", data: await base64(await toWav(recording)) };
  } catch {
    throw new Error("The voice note could not be prepared. Please record it again.");
  }
}

/** The words spoken in a voice note. */
export async function transcribe(note: Attachment): Promise<string> {
  const failed = "Your words could not be written out.";
  let res: Response;
  try {
    res = await fetch("/api/transcribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: note.data }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (e) {
    throw new Error(e instanceof TypeError ? `You seem to be offline. ${failed}` : failed);
  }
  const body = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || typeof body.text !== "string") throw new Error(body.error || failed);
  return body.text;
}
