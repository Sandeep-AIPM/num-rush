-- BUILD_29 B4: a player can change their name (rate limited). The time of the last change is kept on the player.
alter table public.players add column if not exists last_rename_at timestamptz;
