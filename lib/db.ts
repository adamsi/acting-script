import postgres from 'postgres';

const SCHEMA = `
create table if not exists scripts (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  author text not null default '',
  language text not null default 'he',
  original_file bytea,
  original_name text,
  original_mime text,
  my_character_id uuid,
  last_line_idx int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists characters (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references scripts(id) on delete cascade,
  idx int not null default 0,
  name text not null,
  gender text not null default 'unknown',
  description text not null default '',
  voice_id text not null default ''
);
create table if not exists lines (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references scripts(id) on delete cascade,
  idx int not null,
  character_id uuid not null references characters(id) on delete cascade,
  text text not null,
  spoken_text text not null default '',
  audio bytea,
  audio_timings jsonb,
  audio_hash text
);
alter table scripts add column if not exists user_id text;
create index if not exists scripts_user_idx on scripts(user_id, updated_at desc);
create table if not exists usage_events (
  id bigint generated always as identity primary key,
  user_id text not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_idx on usage_events(user_id, kind, created_at);
create table if not exists worksheets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null default '',
  author text not null default '',
  lines jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists worksheets_user_idx on worksheets(user_id, updated_at desc);
alter table lines add column if not exists audio_improved boolean not null default false;
alter table usage_events add column if not exists amount int not null default 0;
alter table usage_events add column if not exists personal boolean not null default false;
create index if not exists usage_events_time_idx on usage_events(created_at);
alter table lines add column if not exists action text not null default '';
create table if not exists arcs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  character text not null,
  parts jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists arcs_user_idx on arcs(user_id, updated_at desc);
create table if not exists app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table lines add column if not exists audio_mime text;
alter table lines add column if not exists audio_source text;
alter table scripts add column if not exists recording_mode text not null default 'ai';
alter table scripts add column if not exists play_mode text not null default 'tap';
create table if not exists rehearsals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  user_name text not null default '',
  title text not null default '',
  day text not null,
  start_min int not null,
  end_min int not null,
  weekly boolean not null default false,
  until text,
  skipped jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists rehearsals_day_idx on rehearsals(day);
create table if not exists gemini_usage (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  model text not null default '',
  purpose text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0
);
alter table gemini_usage add column if not exists user_id text not null default '';
create index if not exists gemini_usage_time_idx on gemini_usage(created_at);
create table if not exists ai_cache (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now()
);
alter table lines add column if not exists vowel_text text;
alter table lines add column if not exists vowel_src text;
create index if not exists lines_audio_hash_idx on lines(audio_hash) where audio_source = 'ai';
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  kind text not null,
  message text not null,
  page text not null default '',
  device text not null default '',
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists feedback_time_idx on feedback(created_at desc);
create table if not exists studio_visits (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  account_name text not null default '',
  signature text not null,
  rules text not null,
  signed_at timestamptz not null default now(),
  locked_at timestamptz,
  checklist jsonb
);
alter table studio_visits add column if not exists id_number text not null default '';
create index if not exists studio_visits_user_idx on studio_visits(user_id, signed_at desc);
create index if not exists studio_visits_time_idx on studio_visits(signed_at desc);
create table if not exists class_photos (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  course text not null,
  month int not null,
  year int not null,
  open boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default now()
);
create table if not exists class_entries (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references class_photos(id) on delete cascade,
  role text not null default 'participant',
  name text not null,
  id_number text not null default '',
  email text not null default '',
  photo bytea,
  photo_mime text not null default 'image/jpeg',
  photo_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists class_entries_class_idx on class_entries(class_id, created_at);
create table if not exists meeting_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists meeting_slots (
  id uuid primary key default gen_random_uuid(),
  day text not null,
  start_min int not null,
  minutes int not null,
  category_id uuid references meeting_categories(id) on delete set null,
  booked_by text,
  booked_name text not null default '',
  booked_category_id uuid references meeting_categories(id) on delete set null,
  note text not null default '',
  booked_at timestamptz,
  created_at timestamptz not null default now()
);
alter table meeting_categories add column if not exists minutes int not null default 45;
create index if not exists meeting_slots_day_idx on meeting_slots(day, start_min);
create table if not exists agreements (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  year int not null,
  name text not null,
  id_number text not null,
  phone text not null,
  address text not null default '',
  email text not null,
  signature text not null,
  text text not null,
  signed_at timestamptz not null default now()
);
create index if not exists agreements_user_idx on agreements(user_id, year);
create index if not exists agreements_year_idx on agreements(year, signed_at desc);
create index if not exists lines_script_idx on lines(script_id, idx);
create index if not exists characters_script_idx on characters(script_id, idx);
`;

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __sql?: Sql; __migrated?: Promise<unknown> };

/** Returns a connected client; creates the tables on first use. */
export async function db(): Promise<Sql> {
  if (!g.__sql) {
    const url = process.env.DB_URL;
    if (!url) throw new Error('DB_URL is not configured');
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    g.__sql = postgres(url, {
      prepare: false, // required for Supabase transaction pooler
      max: 3,
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: local ? false : 'require',
      onnotice: () => {},
    });
  }
  if (!g.__migrated) {
    g.__migrated = g.__sql.unsafe(SCHEMA).catch((e) => {
      g.__migrated = undefined;
      throw e;
    });
  }
  await g.__migrated;
  return g.__sql;
}
