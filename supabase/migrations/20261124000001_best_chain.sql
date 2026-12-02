-- BUILD_26 D1: the highest chain joins the score (null for rows made before), and the public board returns what the new screen shows:
-- rank, name, score, stage, chain, run time (no date). The date column stays stored (updated_at). Ties share a rank; the earlier score lists first.
alter table public.scores add column if not exists best_chain integer check (best_chain is null or best_chain >= 0);

drop function if exists public.leaderboard(text, integer, integer, integer);
drop function if exists public.leaderboard_me(text, integer, text);

create function public.leaderboard(p_board text, p_version integer, p_limit integer default 50, p_offset integer default 0)
returns table (rank bigint, name text, score bigint, stage integer, best_chain integer, run_seconds integer)
language sql stable security definer set search_path = public as $$
  select r.rank, r.name, r.score, r.stage, r.best_chain, r.run_seconds
  from (
    select rank() over (order by s.score desc) as rank, p.username as name, s.score, s.stage, s.best_chain, s.run_seconds, s.updated_at
    from public.scores s join public.players p on p.id = s.player_id
    where s.board = p_board and s.board_version = p_version
  ) r
  order by r.rank, r.updated_at asc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

create function public.leaderboard_me(p_board text, p_version integer, p_name text)
returns table (rank bigint, name text, score bigint, stage integer, best_chain integer, run_seconds integer)
language sql stable security definer set search_path = public as $$
  select r.rank, r.name, r.score, r.stage, r.best_chain, r.run_seconds
  from (
    select rank() over (order by s.score desc) as rank, p.username as name, s.score, s.stage, s.best_chain, s.run_seconds
    from public.scores s join public.players p on p.id = s.player_id
    where s.board = p_board and s.board_version = p_version
  ) r
  where lower(r.name) = lower(p_name);
$$;

revoke all on function public.leaderboard(text, integer, integer, integer) from public;
revoke all on function public.leaderboard_me(text, integer, text) from public;
grant execute on function public.leaderboard(text, integer, integer, integer) to anon, authenticated;
grant execute on function public.leaderboard_me(text, integer, text) to anon, authenticated;
