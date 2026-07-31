-- Run this once in your Supabase project's SQL editor (Supabase dashboard -> SQL Editor -> New query).
-- It creates the two tables the backend needs: accounts, and who's paired with whom.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  pin_hash text not null,
  created_at timestamptz default now()
);

create table if not exists pairs (
  id uuid primary key default gen_random_uuid(),
  user_a text not null references users(username),
  user_b text not null references users(username),
  created_at timestamptz default now(),
  unique (user_a, user_b)
);

-- The backend connects with the Supabase "service role" key, which bypasses
-- Row Level Security entirely — so no RLS policies are required for this to work.
-- If you'd rather enable RLS for defense-in-depth, that's fine too, since the
-- service role key ignores it regardless.
