// Idempotent schema, applied automatically on first query of each server instance.
// Statements are separated by ";\n" (see db.ts).
export const SCHEMA_SQL = `
create table if not exists users (
  id serial primary key,
  name text not null,
  phone text not null unique,
  password_hash text not null,
  role text not null default 'citizen',
  anonymous_default boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  reliability integer not null default 50,
  last_lat double precision,
  last_lng double precision,
  last_located_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists files (
  id text primary key,
  owner_id integer references users(id) on delete set null,
  name text not null,
  mime text not null,
  size integer not null,
  purpose text not null,
  is_public boolean not null default false,
  blob_path text,
  data_b64 text,
  created_at timestamptz not null default now()
);
create table if not exists reports (
  id serial primary key,
  code text unique,
  kind text not null default 'standard',
  type text not null,
  description text,
  radius_km integer,
  lat double precision,
  lng double precision,
  location_label text,
  anonymous boolean not null default false,
  reporter_id integer references users(id) on delete set null,
  status text not null default 'review',
  priority text not null default 'medium',
  cluster_id integer,
  confirmations integer not null default 0,
  officer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reports_status_idx on reports (status, created_at desc);
create index if not exists reports_reporter_idx on reports (reporter_id, created_at desc);
create table if not exists report_files (
  report_id integer not null references reports(id) on delete cascade,
  file_id text not null references files(id) on delete cascade,
  primary key (report_id, file_id)
);
create table if not exists report_events (
  id serial primary key,
  report_id integer not null references reports(id) on delete cascade,
  status text not null,
  note text,
  actor_id integer references users(id) on delete set null,
  public boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists alerts (
  id serial primary key,
  report_id integer references reports(id) on delete set null,
  type text not null,
  title text not null,
  body text,
  priority text not null default 'medium',
  lat double precision not null,
  lng double precision not null,
  location_label text,
  radius_km integer not null default 5,
  status text not null default 'active',
  recipients integer not null default 0,
  created_by integer references users(id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists alerts_status_idx on alerts (status, created_at desc);
create table if not exists sightings (
  id serial primary key,
  report_id integer references reports(id) on delete set null,
  alert_id integer references alerts(id) on delete set null,
  target_type text not null,
  description text,
  lat double precision,
  lng double precision,
  location_label text,
  file_id text references files(id) on delete set null,
  reporter_id integer references users(id) on delete set null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create table if not exists documents (
  id serial primary key,
  user_id integer not null references users(id) on delete cascade,
  doc_type text not null,
  file_id text references files(id) on delete set null,
  status text not null default 'pending',
  note text,
  reviewed_by integer references users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists notifications (
  id serial primary key,
  user_id integer not null references users(id) on delete cascade,
  type text not null default 'info',
  title text not null,
  message text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create table if not exists push_subscriptions (
  id serial primary key,
  user_id integer not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create table if not exists news (
  id serial primary key,
  title text not null,
  summary text not null,
  content text not null,
  category text not null default 'توعية',
  type text not null default 'info',
  created_by integer references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists calls (
  id serial primary key,
  caller_id integer not null references users(id) on delete cascade,
  officer_id integer references users(id) on delete set null,
  mode text not null default 'audio',
  status text not null default 'ringing',
  offer text,
  answer text,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);
create table if not exists audit_log (
  id serial primary key,
  actor_id integer references users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
)
`;
