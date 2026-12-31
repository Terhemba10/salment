"use client";
import { ArrowUp, Camera, FileText, Image as ImageIcon, Mic, Pause, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ImportDialog from "@/components/ImportDialog";
import { note, send } from "@/lib/agent-chat";
import { MAX_RECORD_SECONDS } from "@/lib/attachment-rules";
import { Attachment, fromFile, fromRecording, transcribe } from "@/lib/attachments";
import { liveSpeechSupported, listen, LiveSpeech } from "@/lib/live-speech";
import { readSheets } from "@/lib/read-sheet";
import type { Sheet } from "@/lib/sheets";
import { MAX_MESSAGE_LENGTH } from "@/lib/types";

/** An example on the Agent page asks to be put in the message box. */
export const FILL_EVENT = "salment:fill";

const ICONS = { plus: Plus, mic: Mic, send: ArrowUp, pause: Pause, trash: Trash2, camera: Camera, photo: ImageIcon, file: FileText, close: X };

function Icon({ name }: { name: keyof typeof ICONS }) {
  const Glyph = ICONS[name];
  return <Glyph aria-hidden />;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function Composer({ busy, waiting }: { busy: boolean; waiting: boolean }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<Attachment | null>(null);
  const [problem, setProblem] = useState("");
  const [spreadsheet, setSpreadsheet] = useState<{ name: string; sheets: Sheet[] } | null>(null);
  const [menu, setMenu] = useState(false);
  const [recording, setRecording] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [writing, setWriting] = useState(false);
  const [listening, setListening] = useState(false); // words are appearing in the box as they are said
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
  const live = useRef<LiveSpeech | null>(null);
  const liveBroken = useRef(false);
  const beforeSpeech = useRef(""); // what the box held before the microphone was tapped

  useEffect(() => {
    const fill = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      box.current?.focus();
    };
    window.addEventListener(FILL_EVENT, fill);
    return () => window.removeEventListener(FILL_EVENT, fill);
  }, []);

  // Leaving the page must switch the microphone off.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      live.current?.abort();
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
    if (listening) el.scrollTop = el.scrollHeight; // keep the newest words in view
  }, [text, recording, writing, listening]);

  useEffect(() => {
    if (!recording && !listening) return;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, [recording, listening]);

  // The same time limit as a recording: stop listening and leave the words in the box.
  useEffect(() => {
    if (listening && seconds >= MAX_RECORD_SECONDS) live.current?.stop();
  }, [listening, seconds]);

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
    if (listening) return stopListening(true);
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
    if (!picked) return;
    // Spreadsheets are opened here first, to be looked at, asked about or imported.
    if (/\.(xlsx|csv)$/i.test(picked.name)) return void openSpreadsheet(picked);
    void prepare(() => fromFile(picked)).then((made) => made && setFile(made));
  }

  async function openSpreadsheet(picked: File) {
    setProblem("");
    setPreparing(true);
    try {
      const sheets = await readSheets(picked);
      if (!sheets.length) setProblem("That file has no sheets.");
      else setSpreadsheet({ name: picked.name.slice(-80), sheets });
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setPreparing(false);
    }
  }

  function ask(name: string, csv: string) {
    setSpreadsheet(null);
    void prepare(() => fromFile(new File([csv], name, { type: "text/csv" }))).then((made) => made && setFile(made));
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

  /** Words appear in the box while speaking. Browsers that cannot do this record a voice note instead. */
  function startVoice() {
    if (liveBroken.current || !liveSpeechSupported()) return void startRecording();
    setProblem("");
    setMenu(false);
    beforeSpeech.current = text;
    sendAfterStop.current = false;
    try {
      live.current = listen(text, {
        onText: setText,
        onEnd: (all, error) => {
          live.current = null;
          setListening(false);
          if (error === "blocked") return setProblem("The microphone could not be used. Allow microphone access in your browser, then try again.");
          if (error === "unavailable") {
            liveBroken.current = true;
            if (all.trim() === beforeSpeech.current.trim()) return void startRecording();
            return setProblem("Live words stopped. Tap the microphone to carry on with a recording.");
          }
          if (all.length > MAX_MESSAGE_LENGTH) setProblem(`That is longer than ${MAX_MESSAGE_LENGTH} characters. Please shorten it before sending.`);
          else if (sendAfterStop.current && all.trim()) {
            if (!busy) deliver(all, file);
          }
        },
      });
      setSeconds(0);
      setListening(true);
    } catch {
      liveBroken.current = true;
      void startRecording();
    }
  }

  function stopListening(sendNow: boolean) {
    sendAfterStop.current = sendNow;
    live.current?.stop();
  }

  function discardSpeech() {
    live.current?.abort();
    live.current = null;
    setListening(false);
    setText(beforeSpeech.current);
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
    <>
    {spreadsheet && (
      <ImportDialog
        file={spreadsheet.name}
        sheets={spreadsheet.sheets}
        onAsk={ask}
        onClose={() => setSpreadsheet(null)}
        onDone={(message) => {
          setSpreadsheet(null);
          note(message);
        }}
      />
    )}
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
              {listening ? (
                <button type="button" className="icon" onClick={discardSpeech} aria-label="Delete these words" title="Delete">
                  <Icon name="trash" />
                </button>
              ) : (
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
              )}
              <textarea
                ref={box}
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={listening}
                onPointerDown={() => listening && stopListening(false)}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={1}
                aria-label="Message"
                placeholder={listening ? "Listening… speak now" : waiting ? "Approve or Cancel above first" : "Message Salment"}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit();
                  }
                }}
              />
              {listening ? (
                <>
                  <span className="rec" style={{ flex: "none" }}>
                    <span className="dot" aria-hidden="true" />
                    <span role="timer">{clock(seconds)}</span>
                  </span>
                  <button type="button" className="icon" onClick={() => stopListening(false)} aria-label="Pause and edit" title="Pause and edit">
                    <Icon name="pause" />
                  </button>
                  <button type="button" className="icon send" onClick={() => stopListening(true)} disabled={busy} aria-label="Send" title="Send">
                    <Icon name="send" />
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="icon" onClick={startVoice} disabled={busy || preparing} aria-label="Record a voice note" title="Voice note">
                    <Icon name="mic" />
                  </button>
                  {ready && (
                    <button className="icon send" disabled={busy || preparing} aria-label="Send" title="Send">
                      <Icon name="send" />
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={chosen} />
      <input ref={photos} type="file" hidden accept="image/*" onChange={chosen} />
      <input ref={documents} type="file" hidden accept="application/pdf,text/plain,text/csv,.pdf,.csv,.txt,.md,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={chosen} />
      {text.length >= MAX_MESSAGE_LENGTH * 0.8 && (
        <span className="muted count">
          {text.length}/{MAX_MESSAGE_LENGTH}
          {text.length >= MAX_MESSAGE_LENGTH && " — that is the longest message allowed"}
        </span>
      )}
      <p className="muted count ai-line">Free AI: Google may use what you send to improve its products. Don’t send sensitive information. Voice typing may send your audio to your browser’s speech service.</p>
    </form>
    </>
  );
}
