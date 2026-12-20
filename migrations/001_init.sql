create table if not exists source_reels (
  id text primary key,
  code text not null,
  title text not null,
  format text not null default 'Sit-Down / Walk Value',
  source_file text not null default '',
  core_idea text not null default '',
  caption text not null default '',
  frameio_url text not null default '',
  client_name text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists variations (
  id text primary key,
  reel_id text not null references source_reels(id) on delete cascade,
  label text not null,
  title text not null default '',
  format text not null default '',
  status_queue boolean not null default true,
  status_trial boolean not null default false,
  status_main boolean not null default false,
  status_linkedin boolean not null default false,
  trial_posted_at timestamptz,
  main_posted_at timestamptz,
  linkedin_posted_at timestamptz,
  overlay_hook text not null default '',
  caption text not null default '',
  music_track text not null default '',
  core_idea text not null default '',
  speed text not null default '',
  frameio_url text not null default '',
  instagram_url text not null default '',
  linkedin_url text not null default '',
  thumbnail_url text not null default '',
  thumbnail_mime text not null default '',
  thumbnail_bytes bytea,
  views integer not null default 0,
  likes integer not null default 0,
  comments integer not null default 0,
  shares integer not null default 0,
  saves integer not null default 0,
  avg_watch_time_sec numeric,
  retention_pct numeric,
  notes text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists variations_reel_id_idx on variations (reel_id);
create index if not exists variations_status_trial_idx on variations (status_trial);
create index if not exists source_reels_code_idx on source_reels (code);
