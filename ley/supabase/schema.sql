-- HollyAI Ley · firm platform tables, in the "HollyAI CO" Supabase project (shared with the hospital app,
-- hence the ley_ prefix). Run once in Supabase → SQL Editor.
-- Applied to the HollyAI CO project on 2026-12-04.
-- The site's API uses the service_role key (server only), so RLS is on with no public policies:
-- nobody can read these tables with the anon key.

create table if not exists ley_firms (
  id          text primary key,
  name        text not null default '',
  whatsapp    text not null default '',
  lang        text not null default 'es',
  config      jsonb not null default '{}'::jsonb,   -- routing, hot-case rules, routine tasks
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Logins. The owner (role 'owner') created the firm and holds the trial/plan; people the owner invites
-- get role 'member' (no billing, can't change firm settings). Members start with an empty hash until
-- they set a password from the invite link.
create table if not exists ley_accounts (
  email          text primary key,
  name           text not null,
  firm_id        text not null references ley_firms(id) on delete cascade,
  salt           text not null,
  hash           text not null,                     -- scrypt
  plan           text not null default '',          -- esencial | inicial | redes
  created_at     timestamptz not null default now(),
  trial_ends_at  timestamptz not null default now() + interval '15 days',
  paid_until     timestamptz,
  role           text not null default 'owner'      -- owner | member
);
-- Added 2026-12-05 to an existing table:
alter table ley_accounts add column if not exists role text not null default 'owner';
-- Added 2026-12-09: Stripe billing (see api/_stripe.js)
alter table ley_accounts add column if not exists stripe_customer text;
alter table ley_accounts add column if not exists stripe_sub text;
create index if not exists accounts_firm on ley_accounts(firm_id);

-- The team list: who receives ley_cases on WhatsApp.
create table if not exists ley_members (
  firm_id       text not null references ley_firms(id) on delete cascade,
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
create index if not exists members_phone on ley_members(phone_digits);

create table if not exists ley_cases (
  firm_id      text not null references ley_firms(id) on delete cascade,
  id           text not null,
  client       text not null default '',
  area         text not null default '',
  status       text not null default 'nuevo',
  assigned_to  text,
  created_at   timestamptz not null default now(),
  primary key (firm_id, id)
);

alter table ley_firms    enable row level security;
alter table ley_accounts enable row level security;
alter table ley_members  enable row level security;
alter table ley_cases    enable row level security;

-- Added 2026-12-05: real cases from client chats.
alter table ley_cases add column if not exists phone   text    not null default '';   -- client's WhatsApp (digits)
alter table ley_cases add column if not exists hot     boolean not null default false;
alter table ley_cases add column if not exists details jsonb;                         -- Holly's summary + documents

-- Client conversations on Holly's WhatsApp. One row per client number; messages are insert-only.
create table if not exists ley_chats (
  phone       text primary key,                     -- digits
  firm_id     text not null references ley_firms(id) on delete cascade,
  status      text not null default 'open',         -- open | done
  case_id     text,
  name        text not null default '',             -- WhatsApp profile name
  started_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table if not exists ley_chat_msgs (
  id          bigserial primary key,
  phone       text not null,
  role        text not null,                        -- user | assistant
  text        text not null default '',
  media       jsonb,                                -- {type, id, filename, mime} for photos/documents
  created_at  timestamptz not null default now()
);
create index if not exists chat_msgs_phone on ley_chat_msgs(phone, id);
alter table ley_chats     enable row level security;
alter table ley_chat_msgs enable row level security;
