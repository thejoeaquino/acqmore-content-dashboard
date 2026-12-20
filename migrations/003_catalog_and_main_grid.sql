alter table variations add column if not exists reach integer not null default 0;
alter table variations add column if not exists metrics_synced boolean not null default false;
alter table variations add column if not exists main_grid_requested boolean not null default false;
alter table variations add column if not exists main_grid_status text not null default '';
alter table variations add column if not exists main_grid_requested_at timestamptz;
alter table variations add column if not exists frame_io_synced boolean not null default false;

create table if not exists catalog_meta (
  key text primary key,
  value text not null
);

create index if not exists variations_main_grid_status_idx on variations (main_grid_status);
