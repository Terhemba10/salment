// In-memory counters. Each server instance keeps its own, so this is a brake, not a hard guarantee.
// Google's free-tier quota is the hard ceiling.
export const PER_MINUTE = 15;
export const PER_DAY = 150;
const ALL_VISITORS_PER_DAY = 1000;

const hits = new Map<string, number[]>();
let day = "";
let total = 0;

export function checkLimit(visitor: string, now = Date.now()): string | null {
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    total = 0;
    hits.clear();
  }
  const recent = hits.get(visitor) ?? [];
  if (recent.length >= PER_DAY) return "You have reached today's limit for the agent. It resets at midnight UTC. The rest of the app still works.";
  if (recent.filter((t) => now - t < 60_000).length >= PER_MINUTE) return "You are sending messages quickly. Please wait a minute and try again. The rest of the app still works.";
  if (total >= ALL_VISITORS_PER_DAY) return "The agent is very busy today and has reached its limit. Please try again tomorrow. The rest of the app still works.";
  recent.push(now);
  hits.set(visitor, recent);
  total++;
  return null;
}
