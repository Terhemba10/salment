"use client";
// Live voice typing with the browser's own speech recognition: words arrive while the person speaks.

type Result = { 0: { transcript: string } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type Scope = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export type SpeechProblem = "blocked" | "unavailable";
export type LiveSpeech = { stop(): void; abort(): void };

const engine = () => (typeof window === "undefined" ? undefined : (window as unknown as Scope).SpeechRecognition ?? (window as unknown as Scope).webkitSpeechRecognition);

export const liveSpeechSupported = () => !!engine();

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

/** Listens until stopped, adding what is heard after `before`. */
export function listen(before: string, on: { onText(all: string): void; onEnd(all: string, problem?: SpeechProblem): void }): LiveSpeech {
  const Engine = engine()!;
  const r = new Engine();
  r.lang = navigator.language || "en-US";
  // Android repeats words in continuous mode, so there it listens one phrase at a time.
  r.continuous = !/Android/i.test(navigator.userAgent);
  r.interimResults = true;

  let kept = before; // text from phrases that have finished
  let all = before;
  let stopping = false;
  let problem: SpeechProblem | undefined;

  r.onresult = (e) => {
    all = join(kept, Array.from(e.results, (x) => x[0].transcript.trim()).join(" "));
    on.onText(all);
  };
  r.onerror = (e) => {
    // Silence ("no-speech") is not a failure: it simply starts listening again.
    if (e.error === "no-speech" || e.error === "aborted") return;
    problem = e.error === "not-allowed" ? "blocked" : "unavailable";
  };
  r.onend = () => {
    kept = all;
    if (!stopping && !problem) {
      try {
        return r.start();
      } catch {
        problem = "unavailable";
      }
    }
    on.onEnd(all, problem);
  };
  r.start();

  return {
    stop() {
      stopping = true;
      r.stop();
    },
    abort() {
      stopping = true;
      r.onresult = r.onerror = r.onend = null;
      r.abort();
    },
  };
}
