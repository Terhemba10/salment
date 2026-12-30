// Retry once when a model is busy, then switch to a backup, all inside one time budget.
export const PRIMARY_MODEL = "gemini-3.5-flash-lite";
export const BACKUP_MODEL = "gemini-3.8-flash";
export const BUDGET_MS = 28_000;

/** status is Google's HTTP code, or 0 when we gave up waiting or could not connect. */
export type Failure = { model: string; status: number; message: string };
export type Attempt<T> = (model: string, timeoutMs: number) => Promise<T>;

const BUSY = new Set([0, 500, 502, 503, 504]);

type Options = {
  primary: string;
  backup: string;
  statusOf: (e: unknown) => number;
  onFailure?: (f: Failure) => void;
  now?: () => number;
  pause?: (ms: number) => Promise<unknown>;
};

export async function withFallback<T>(attempt: Attempt<T>, options: Options): Promise<{ value: T; model: string } | { failures: Failure[] }> {
  const { primary, backup, statusOf, onFailure, now = Date.now, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)) } = options;
  const deadline = now() + BUDGET_MS;
  // [model, longest wait]. The last entry leaves room inside the budget even if the first two time out.
  const plan: [string, number][] =
    primary === backup
      ? [[backup, 14_000], [backup, 12_000]]
      : [[primary, 11_000], [primary, 7_000], [backup, BUDGET_MS]];
  const failures: Failure[] = [];

  for (let i = 0; i < plan.length; i++) {
    const [model, cap] = plan[i];
    const left = deadline - now();
    if (left < 2_000) break;
    try {
      return { value: await attempt(model, Math.min(cap, left)), model };
    } catch (e) {
      const failure = { model, status: statusOf(e), message: e instanceof Error ? e.message.slice(0, 500) : String(e) };
      failures.push(failure);
      onFailure?.(failure);
      // Used-up quota or a missing model will not fix itself in a second: go straight to the next model.
      if (failure.status === 429 || failure.status === 404) {
        while (plan[i + 1]?.[0] === model) i++;
      } else if (!BUSY.has(failure.status)) {
        break; // a bad key or bad request fails the same way everywhere
      } else if (plan[i + 1]?.[0] === model) {
        await pause(1_000);
      }
    }
  }
  return { failures };
}

export function failureMessage(failures: Failure[]): { status: number; error: string } {
  const statuses = failures.map((f) => f.status);
  if (statuses.includes(429))
    return { status: 429, error: "The free AI quota is used up for now. Please try again later. The rest of the CRM still works." };
  if (statuses.length && statuses.every((s) => BUSY.has(s)))
    return { status: 503, error: "Google's free AI models are busy and did not answer in time. Please try again in a minute. The rest of the CRM still works." };
  return { status: 502, error: "The agent could not reach the AI service. Please try again later. The rest of the CRM still works." };
}
