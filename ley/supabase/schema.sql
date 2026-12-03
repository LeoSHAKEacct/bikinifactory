-- HollyAI Ley · firm platform tables. Run once in Supabase → SQL Editor.
-- The site's API uses the service_role key (server only), so RLS is on with no public policies:
-- nobody can read these tables with the anon key.

create table if not exists firms (
  id          text primary key,
  name        text not null default '',
  whatsapp    text not null default '',
  lang        text not null default 'es',
  config      jsonb not null default '{}'::jsonb,   -- routing, hot-case rules, routine tasks
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- One login per firm. 15-day free trial, then paid_until decides access.
create table if not exists accounts (
  email          text primary key,
  name           text not null,
  firm_id        text not null references firms(id) on delete cascade,
  salt           text not null,
  hash           text not null,                     -- scrypt
  plan           text not null default '',          -- esencial | inicial | redes
  created_at     timestamptz not null default now(),
  trial_ends_at  timestamptz not null default now() + interval '15 days',
  paid_until     timestamptz
);
create index if not exists accounts_firm on accounts(firm_id);

-- The team list: who receives cases on WhatsApp.
create table if not exists members (
  firm_id       text not null references firms(id) on delete cascade,
  id            text not null,
  position      int  not null default 0,
  name          text not null,
  phone         text not null default '',
  phone_digits  text not null default '',
  email         text,
  role          text not null default 'abogado',    -- socio | abogado | asistente
  areas         text[] not null default '{}',
  max_per_day   int  not null default 10,
  active        boolean not null default true,
  primary key (firm_id, id)
);
create index if not exists members_phone on members(phone_digits);

create table if not exists cases (
  firm_id      text not null references firms(id) on delete cascade,
  id           text not null,
  client       text not null default '',
  area         text not null default '',
  status       text not null default 'nuevo',
  assigned_to  text,
  created_at   timestamptz not null default now(),
  primary key (firm_id, id)
);

alter table firms    enable row level security;
alter table accounts enable row level security;
alter table members  enable row level security;
alter table cases    enable row level security;
