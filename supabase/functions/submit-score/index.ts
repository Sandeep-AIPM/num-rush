// submit-score: the ONLY way a name or a score gets into the database (BUILD_25). It runs with the service key, which exists only inside Supabase.
//   {action:'register', username}                          -> creates the player, returns a random secret (only its hash is stored)
//   {action:'submit', username, secret, board, score, ...} -> checks the secret, the rate limit, the run, then keeps the player's best score per board
import { createClient } from 'npm:@supabase/supabase-js@2';
import { nameProblem, SUBMIT_COOLDOWN_S, RENAME_COOLDOWN_S } from './rules.ts';
import { checkRun } from './run.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const enc = new TextEncoder();
async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function randomSecret(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const safeEqual = (a: string, b: string) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
// counts of why a score was refused (no names, no personal data): written to the function log only
// BUILD_33: a run check also says which stage and which numbers failed (detail), in the log and in the answer, so a refused score is never a mystery.
const refuse = (reason: string, status = 400, detail?: string) => { console.log('refused:' + reason + (detail ? ' ' + detail : '')); return json({ ok: false, error: reason, ...(detail ? { detail } : {}) }, status); };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ ok: false, error: 'bad_request' }, 400); }

  // ---- register a username ----
  if (body.action === 'register') {
    const problem = nameProblem(body.username);
    if (problem) return json({ ok: false, error: problem });
    const username = String(body.username).trim();
    const secret = randomSecret();
    const { error } = await db.from('players').insert({ username, token_hash: await sha256(secret) });
    if (error) return json({ ok: false, error: error.code === '23505' ? 'taken' : 'server' }, error.code === '23505' ? 200 : 500);
    return json({ ok: true, username, secret });
  }

  // ---- change a name (BUILD_29 B4): the player's own secret, the same name rules and the same unique, case-insensitive rule; scores follow (they use the player id) ----
  if (body.action === 'rename') {
    const { username, secret, new_username } = body as Record<string, any>;
    if (typeof username !== 'string' || typeof secret !== 'string' || secret.length < 20) return refuse('auth', 401);
    const { data: player } = await db.from('players').select('id, token_hash, last_rename_at').ilike('username', username.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (!player || !safeEqual(await sha256(secret), player.token_hash)) return refuse('auth', 401);
    if (player.last_rename_at && Date.now() - new Date(player.last_rename_at).getTime() < RENAME_COOLDOWN_S * 1000) return refuse('rate', 429);
    const problem = nameProblem(new_username);
    if (problem) return json({ ok: false, error: problem });
    const fresh = String(new_username).trim();
    if (fresh === username) return json({ ok: false, error: 'taken' }); // not a change
    const { error } = await db.from('players').update({ username: fresh, last_rename_at: new Date().toISOString() }).eq('id', player.id);
    if (error) return json({ ok: false, error: error.code === '23505' ? 'taken' : 'server' }, error.code === '23505' ? 200 : 500);
    return json({ ok: true, username: fresh });
  }

  // ---- submit a score ----
  if (body.action === 'submit') {
    const { username, secret, board, board_version, game_version, score, stage, run_seconds, record, best_chain } = body as Record<string, any>;
    if (typeof username !== 'string' || typeof secret !== 'string' || secret.length < 20) return refuse('auth', 401);
    if (board !== 'live' && board !== 'test') return refuse('board');
    if (!Number.isInteger(score) || !Number.isInteger(stage) || !Number.isInteger(board_version) || score < 0 || stage < 1 || typeof game_version !== 'string' || game_version.length > 20) return refuse('numbers');
    const seconds = Number.isFinite(run_seconds) ? Math.max(0, Math.round(run_seconds)) : 0;

    const { data: player } = await db.from('players').select('id, token_hash, last_submit_at').ilike('username', username.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (!player || !safeEqual(await sha256(secret), player.token_hash)) return refuse('auth', 401);
    // one submit per player per SUBMIT_COOLDOWN_S seconds
    if (player.last_submit_at && Date.now() - new Date(player.last_submit_at).getTime() < SUBMIT_COOLDOWN_S * 1000) return refuse('rate', 429);
    await db.from('players').update({ last_submit_at: new Date().toISOString() }).eq('id', player.id);

    const chain = Number.isInteger(best_chain) ? best_chain : null;
    const verdict = checkRun({ score, stage, run_seconds: seconds, record, best_chain: chain });
    if (!verdict.ok) return refuse(verdict.reason, 400, verdict.detail);

    const { data: old } = await db.from('scores').select('score, board_version').eq('player_id', player.id).eq('board', board).maybeSingle();
    // the server is the judge: only a better score (or the first score on a new board version) is kept
    const better = !old || old.board_version !== board_version || score > Number(old.score);
    if (better) {
      const { error } = await db.from('scores').upsert({ player_id: player.id, board, score, stage, game_version, board_version, run_seconds: seconds, best_chain: chain, updated_at: new Date().toISOString() });
      if (error) return json({ ok: false, error: 'server' }, 500);
    }
    const best = better ? score : Number(old!.score);
    const { count } = await db.from('scores').select('player_id', { count: 'exact', head: true }).eq('board', board).eq('board_version', board_version).gt('score', best);
    return json({ ok: true, improved: better, best, rank: (count ?? 0) + 1 });
  }
  return json({ ok: false, error: 'bad_request' }, 400);
});
