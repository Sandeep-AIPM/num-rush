// The server-side score check (the run record check) lives in a private repository.
// This stub only keeps the function's imports valid. It accepts nothing, so a copy of this function built from this repo can never publish a score.
export type Claim = { score: number; stage: number; run_seconds: number; record: unknown; best_chain?: number | null };
export type Verdict = { ok: true } | { ok: false; reason: string; detail?: string };
export function checkRun(_claim: Claim): Verdict {
  return { ok: false, reason: 'not_available', detail: 'the score check is in a private repository' };
}
