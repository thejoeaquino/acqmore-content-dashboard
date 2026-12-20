alter table variations add column if not exists why_it_worked text not null default '';
alter table variations add column if not exists topic_angle text not null default '';
alter table variations add column if not exists scheduled_at timestamptz;

create index if not exists variations_topic_angle_idx on variations (topic_angle);
create index if not exists variations_scheduled_at_idx on variations (scheduled_at);
