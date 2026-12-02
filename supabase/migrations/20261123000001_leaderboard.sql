-- Num Rush online leaderboard (BUILD_25 B).
-- Two private tables, row level security on, NO public insert or update: every write goes through the `submit-score` Edge Function (service key).
-- Anyone can READ the board through three small RPCs that expose only name, score, stage, version and date (never token hashes).

create table if not exists public.players (
  id             uuid primary key default gen_random_uuid(),
  username       text not null,
  token_hash     text not null,               -- sha-256 of the player secret; the secret itself is only on the player's device
  last_submit_at timestamptz,                 -- for the one-submit-per-10-seconds rate limit
  created_at     timestamptz not null default now(),
  constraint players_username_len check (char_length(username) between 3 and 12)
);
create unique index if not exists players_username_lower_uidx on public.players (lower(username));

create table if not exists public.scores (
  player_id     uuid not null references public.players (id) on delete cascade,
  board         text not null check (board in ('live', 'test')),
  score         bigint not null check (score >= 0),
  stage         integer not null check (stage >= 0),
  game_version  text not null,
  board_version integer not null,
  run_seconds   integer not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (player_id, board)              -- one row per player per board
);
create index if not exists scores_board_rank_idx on public.scores (board, board_version, score desc, updated_at asc);

alter table public.players enable row level security;
alter table public.scores  enable row level security;
-- no policies at all: the anon and authenticated roles can neither read nor write the tables directly
revoke all on public.players from anon, authenticated;
revoke all on public.scores  from anon, authenticated;

-- The public board. Ties share a rank (rank() over score); the earlier score lists first.
create or replace function public.leaderboard(p_board text, p_version integer, p_limit integer default 10, p_offset integer default 0)
returns table (rank bigint, name text, score bigint, stage integer, game_version text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.rank, r.name, r.score, r.stage, r.game_version, r.updated_at
  from (
    select rank() over (order by s.score desc) as rank, p.username as name, s.score, s.stage, s.game_version, s.updated_at
    from public.scores s join public.players p on p.id = s.player_id
    where s.board = p_board and s.board_version = p_version
  ) r
  order by r.rank, r.updated_at asc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

-- One player's own row and real rank (for the pinned row when you are below the top 10).
create or replace function public.leaderboard_me(p_board text, p_version integer, p_name text)
returns table (rank bigint, name text, score bigint, stage integer, game_version text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.rank, r.name, r.score, r.stage, r.game_version, r.updated_at
  from (
    select rank() over (order by s.score desc) as rank, p.username as name, s.score, s.stage, s.game_version, s.updated_at
    from public.scores s join public.players p on p.id = s.player_id
    where s.board = p_board and s.board_version = p_version
  ) r
  where lower(r.name) = lower(p_name);
$$;

-- Live name check while typing: true when the name is free (case-insensitive).
create or replace function public.username_free(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.players where lower(username) = lower(trim(p_name)));
$$;

revoke all on function public.leaderboard(text, integer, integer, integer) from public;
revoke all on function public.leaderboard_me(text, integer, text) from public;
revoke all on function public.username_free(text) from public;
grant execute on function public.leaderboard(text, integer, integer, integer) to anon, authenticated;
grant execute on function public.leaderboard_me(text, integer, text) to anon, authenticated;
grant execute on function public.username_free(text) to anon, authenticated;
