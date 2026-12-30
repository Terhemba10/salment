"use client";
import { useEffect, useRef, useState } from "react";
import { send } from "@/lib/agent-chat";
import { MAX_RECORD_SECONDS } from "@/lib/attachment-rules";
import { Attachment, fromFile, fromRecording, transcribe } from "@/lib/attachments";
import { MAX_MESSAGE_LENGTH } from "@/lib/types";

const PATHS = {
  plus: "M12 5v14M5 12h14",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
  send: "M12 19V5M6 11l6-6 6 6",
  pause: "M9 5v14M15 5v14",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  camera: "M4 8h3l2-3h6l2 3h3v11H4ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  photo: "M4 5h16v14H4ZM4 16l5-5 4 4 3-3 4 4M15.5 9h.01",
  file: "M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6",
  close: "M6 6l12 12M18 6 6 18",
};

function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function Composer({ busy, waiting }: { busy: boolean; waiting: boolean }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<Attachment | null>(null);
  const [problem, setProblem] = useState("");
  const [menu, setMenu] = useState(false);
  const [recording, setRecording] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [writing, setWriting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const camera = useRef<HTMLInputElement>(null);
  const photos = useRef<HTMLInputElement>(null);
  const documents = useRef<HTMLInputElement>(null);
  const attach = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const sendAfterStop = useRef(false);
  const starting = useRef(false);
  const gone = useRef(false);

  // Leaving the page must switch the microphone off.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      const r = recorder.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
        r.stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // The box grows with the message, up to a few lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text, recording, writing]);

  useEffect(() => {
    if (!recording) return;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, [recording]);

  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => !attach.current?.contains(e.target as Node) && setMenu(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  function deliver(message: string, attached: Attachment | null) {
    setText("");
    setFile(null);
    setProblem("");
    void send(message, attached ?? undefined).then((ok) => {
      if (ok) return;
      // Put it back so it can be sent again without choosing or recording it twice.
      setText((now) => now || message);
      setFile((now) => now ?? attached);
    });
  }

  function submit() {
    if (busy || recording || preparing || writing || (!text.trim() && !file)) return;
    deliver(text, file);
  }

  async function prepare(make: () => Promise<Attachment>) {
    setProblem("");
    setPreparing(true);
    try {
      return await make();
    } catch (e) {
      setProblem((e as Error).message);
      return null;
    } finally {
      setPreparing(false);
    }
  }

  function chosen(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (picked) void prepare(() => fromFile(picked)).then((made) => made && setFile(made));
  }

  function choose(input: React.RefObject<HTMLInputElement | null>) {
    setMenu(false);
    input.current?.click();
  }

  // A finished voice note becomes text in the box, where it can be read and corrected.
  async function writeOut(note: Attachment, sendNow: boolean) {
    setWriting(true);
    try {
      const heard = await transcribe(note);
      if (gone.current) return;
      if (!heard) return setProblem("No words could be heard. Please record it again.");
      const all = [text.trim(), heard].filter(Boolean).join(" ");
      if (all.length > MAX_MESSAGE_LENGTH) {
        setText(all);
        setProblem(`That is longer than ${MAX_MESSAGE_LENGTH} characters. Please shorten it before sending.`);
      } else if (sendNow) deliver(all, file);
      else setText(all);
    } catch (e) {
      // Keep the recording so that it is not lost: it can still be sent as a voice note.
      setFile(note);
      setProblem(`${(e as Error).message} You can still send the recording as it is.`);
    } finally {
      setWriting(false);
    }
  }

  async function startRecording() {
    if (starting.current) return;
    starting.current = true;
    setProblem("");
    setMenu(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const off = () => stream.getTracks().forEach((t) => t.stop());
      if (gone.current) return off();
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      const limit = setTimeout(() => r.state === "recording" && r.stop(), MAX_RECORD_SECONDS * 1000);
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        clearTimeout(limit);
        off();
        setRecording(false);
        const sendNow = sendAfterStop.current;
        void prepare(() => fromRecording(new Blob(chunks, { type: r.mimeType }))).then((note) => {
          // At the time limit the words wait in the box instead of being sent.
          if (note) void writeOut(note, sendNow);
        });
      };
      recorder.current = r;
      sendAfterStop.current = false;
      r.start();
      setSeconds(0);
      setRecording(true);
    } catch {
      setProblem("The microphone could not be used. Allow microphone access in your browser, then try again.");
    } finally {
      starting.current = false;
    }
  }

  function stopRecording(sendNow: boolean) {
    sendAfterStop.current = sendNow;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  function discardRecording() {
    const r = recorder.current;
    if (r && r.state !== "inactive") {
      r.onstop = null;
      r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    }
    setRecording(false);
  }

  const ready = !!text.trim() || !!file;

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {problem && (
        <p className="error composer-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="bar">
        {(recording || writing) && text && <p className="draft">{text}</p>}
        {file && (
          <div className="preview">
            {file.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise
              <img src={`data:${file.mimeType};base64,${file.data}`} alt={file.name} />
            ) : file.mimeType.startsWith("audio/") ? (
              <audio controls src={`data:${file.mimeType};base64,${file.data}`} />
            ) : (
              <span className="doc">
                <Icon name="file" />
                <span>{file.name}</span>
              </span>
            )}
            <button type="button" className="remove" onClick={() => setFile(null)} aria-label="Remove attachment">
              <Icon name="close" />
            </button>
          </div>
        )}
        <div className="bar-row">
          {writing ? (
            <span className="rec muted" role="status">
              Writing your words…
            </span>
          ) : recording ? (
            <>
              <button type="button" className="icon" onClick={discardRecording} aria-label="Delete recording" title="Delete">
                <Icon name="trash" />
              </button>
              <span className="rec">
                <span className="dot" aria-hidden="true" />
                <span role="timer">{clock(seconds)}</span>
                <span className="muted">Recording…</span>
              </span>
              <button type="button" className="icon" onClick={() => stopRecording(false)} aria-label="Pause and show my words" title="Pause">
                <Icon name="pause" />
              </button>
              <button type="button" className="icon send" onClick={() => stopRecording(true)} aria-label="Send voice note" title="Send">
                <Icon name="send" />
              </button>
            </>
          ) : (
            <>
              <div className="attach" ref={attach}>
                <button type="button" className="icon" onClick={() => setMenu(!menu)} disabled={busy} aria-expanded={menu} aria-label="Add a photo or file" title="Add">
                  <Icon name="plus" />
                </button>
                {menu && (
                  <div className="attach-menu">
                    <button type="button" className="camera-item" onClick={() => choose(camera)}>
                      <Icon name="camera" /> Camera
                    </button>
                    <button type="button" onClick={() => choose(photos)}>
                      <Icon name="photo" /> Photos
                    </button>
                    <button type="button" onClick={() => choose(documents)}>
                      <Icon name="file" /> Document
                    </button>
                  </div>
                )}
              </div>
              <textarea
                ref={box}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={1}
                aria-label="Message"
                placeholder={waiting ? "Approve or Cancel above first" : "Message Salment"}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit();
                  }
                }}
              />
              <button type="button" className="icon" onClick={() => void startRecording()} disabled={busy || preparing} aria-label="Record a voice note" title="Voice note">
                <Icon name="mic" />
              </button>
              {ready && (
                <button className="icon send" disabled={busy || preparing} aria-label="Send" title="Send">
                  <Icon name="send" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={chosen} />
      <input ref={photos} type="file" hidden accept="image/*" onChange={chosen} />
      <input ref={documents} type="file" hidden accept="application/pdf,text/plain,text/csv,.pdf,.csv,.txt,.md" onChange={chosen} />
      {text.length >= MAX_MESSAGE_LENGTH * 0.8 && (
        <span className="muted count">
          {text.length}/{MAX_MESSAGE_LENGTH}
          {text.length >= MAX_MESSAGE_LENGTH && " — that is the longest message allowed"}
        </span>
      )}
    </form>
  );
}
