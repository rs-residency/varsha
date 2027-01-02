-- LIFEQUEST • Migration 0001 • core schema, RLS, idempotent XP engine
-- Run in Supabase SQL editor or via `supabase db push`.

create extension if not exists "pgcrypto";

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- private-registration guard ----------
create table public.app_config (
  id boolean primary key default true check (id),      -- single row
  private_registration boolean not null default true
);
insert into public.app_config default values;
alter table public.app_config enable row level security;  -- no policies: invisible to clients

create or replace function public.enforce_private_registration() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select private_registration from app_config)
     and exists (select 1 from auth.users) then
    raise exception 'Registration is closed';
  end if;
  return new;
end $$;
create trigger trg_private_registration before insert on auth.users
  for each row execute function public.enforce_private_registration();

-- ---------- profiles & settings ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  player_name text not null default 'Player',
  avatar_url text,
  custom_title text,
  accent_color text default '#0A84FF',
  background_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  timezone text not null default 'UTC',
  animations_enabled boolean not null default true,
  sounds_enabled boolean not null default true,
  haptics_enabled boolean not null default true,
  level_growth int not null default 100,          -- extends XP curve beyond seeded levels
  rank_thresholds jsonb not null default '{"S":95,"A":85,"B":70,"C":50}',
  rest_days int[] not null default '{}',          -- 0=Sun..6=Sat, don't break streaks
  dashboard_layout jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_themes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  base text not null default 'apple-liquid-glass',
  mode text not null default 'system' check (mode in ('light','dark','system')),
  config jsonb not null default '{}',             -- blur, transparency, radius, font, etc.
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index on public.user_themes(user_id) where is_active;

-- ---------- habits ----------
create table public.habit_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, icon text, color text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.habit_categories(id) on delete set null,
  name text not null, icon text, color text,
  tracking_type text not null default 'boolean'
    check (tracking_type in ('boolean','numeric','duration','choice')),
  target_value numeric,
  xp_reward int not null default 10 check (xp_reward >= 0),
  frequency jsonb not null default '{"type":"daily"}',
  sort_order int not null default 0,
  archived_at timestamptz,                         -- soft delete: history is never lost
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.habits(user_id, archived_at);

create table public.habit_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete restrict,
  entry_date date not null,
  habit_name_snapshot text not null,               -- survives renames/deletes
  completed boolean not null default false,
  value numeric,
  completed_at timestamptz,
  details jsonb not null default '{}',             -- food, notes, photo path, duration...
  xp_snapshot int not null default 0,              -- xp_reward at time of completion
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, habit_id, entry_date)           -- one entry per habit per day
);
create index on public.habit_entries(user_id, entry_date);

-- ---------- levels & stats ----------
create table public.levels (
  user_id uuid not null references public.profiles(id) on delete cascade,
  level int not null check (level >= 1),
  xp_required int not null check (xp_required >= 0),
  title text not null,
  primary key (user_id, level)
);

create table public.player_stats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  total_xp int not null default 0,
  current_level int not null default 1,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,                             -- negative = reconciliation reversal
  source_type text not null check (source_type in
    ('habit_entry','quest','achievement','streak_milestone','manual')),
  source_id uuid,
  source_key text,                                 -- e.g. 'streak:7' for milestones
  reason text not null,
  entry_date date,
  created_at timestamptz not null default now()
);
create index on public.xp_transactions(user_id, created_at);
create index on public.xp_transactions(user_id, source_type, source_id);
-- one-time rewards (achievements, streak milestones, quest claims) can never repeat
create unique index xp_once_per_key on public.xp_transactions(user_id, source_type, source_key)
  where source_key is not null;

create table public.daily_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  summary_date date not null,
  completion_pct numeric(5,2) not null default 0,
  xp_earned int not null default 0,
  rank text, quests_completed int not null default 0, quests_total int not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, summary_date)
);

-- ---------- quests ----------
create table public.quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, description text,
  period text not null check (period in ('daily','weekly','monthly','custom')),
  difficulty text not null default 'normal' check (difficulty in ('easy','normal','hard','epic')),
  rule jsonb not null,                             -- {habit_id, metric:'count'|'sum', target:5}
  xp_reward int not null default 50 check (xp_reward >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quest_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_id uuid not null references public.quests(id) on delete cascade,
  period_start date not null, period_end date not null,
  progress numeric not null default 0,
  completed_at timestamptz, claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, quest_id, period_start)
);

-- ---------- achievements, streaks, rewards, reminders ----------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null, name text not null, description text,
  category text not null, icon text, hidden boolean not null default false,
  rule jsonb not null, xp_reward int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, code)
);

create table public.unlocked_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create table public.streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete cascade,  -- null = overall
  current_count int not null default 0, longest_count int not null default 0,
  last_date date,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, habit_id)
);

create table public.player_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reward_type text not null, reward_key text not null,
  unlocked_level int, created_at timestamptz not null default now(),
  unique (user_id, reward_type, reward_key)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete cascade,
  remind_time time not null, days int[] not null default '{0,1,2,3,4,5,6}',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- updated_at triggers + RLS (owner-only) ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','user_settings','user_themes','habit_categories','habits',
    'habit_entries','daily_summaries','quests','quest_progress','achievements','streaks',
    'reminders','player_stats']
  loop
    execute format('create trigger trg_%1$s_upd before update on public.%1$s
      for each row execute function public.set_updated_at()', t);
  end loop;

  foreach t in array array['profiles','user_settings','user_themes','habit_categories','habits',
    'habit_entries','daily_summaries','player_stats','levels','quests','quest_progress',
    'achievements','unlocked_achievements','streaks','reminders','player_rewards','xp_transactions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_select on public.%I for select using (%s = auth.uid())',
      t, case when t='profiles' then 'id' else 'user_id' end);
  end loop;

  -- clients may write these directly
  foreach t in array array['user_settings','user_themes','habit_categories','habits',
    'habit_entries','daily_summaries','quests','achievements','reminders']
  loop
    execute format('create policy owner_write on public.%I for all
      using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create policy profile_update on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- player_stats, xp_transactions, levels, unlocked_achievements, quest_progress, streaks,
-- player_rewards: read-only for clients. Only the SECURITY DEFINER functions below write them.

-- ---------- new-user bootstrap ----------
create or replace function public.bootstrap_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare cat_meals uuid; cat_fit uuid; cat_need uuid;
begin
  insert into profiles(id, player_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'player_name', split_part(new.email,'@',1)));
  insert into user_settings(user_id) values (new.id);
  insert into user_themes(user_id) values (new.id);
  insert into player_stats(user_id) values (new.id);

  insert into levels(user_id, level, xp_required, title)
  select new.id, l, x, t from (values
    (1,0,'Beginner'),(2,100,'Rookie'),(3,250,'Disciplined'),(4,450,'Rising Star'),
    (5,700,'Warrior'),(6,1000,'Athlete'),(7,1400,'Champion'),(8,1900,'Elite'),
    (9,2500,'Master'),(10,3200,'Legend')) v(l,x,t);

  insert into habit_categories(user_id,name,icon,sort_order) values (new.id,'Meals','utensils',1) returning id into cat_meals;
  insert into habit_categories(user_id,name,icon,sort_order) values (new.id,'Fitness','dumbbell',2) returning id into cat_fit;
  insert into habit_categories(user_id,name,icon,sort_order) values (new.id,'Daily Necessities','leaf',3) returning id into cat_need;

  insert into habits(user_id,category_id,name,icon,xp_reward,sort_order,tracking_type,target_value) values
   (new.id,cat_meals,'Breakfast','sunrise',10,1,'boolean',null),
   (new.id,cat_meals,'Mid-day Snack','apple',5,2,'boolean',null),
   (new.id,cat_meals,'Lunch','sandwich',10,3,'boolean',null),
   (new.id,cat_meals,'Evening Snack','cookie',5,4,'boolean',null),
   (new.id,cat_meals,'Dinner','soup',10,5,'boolean',null),
   (new.id,cat_fit,'Gym','dumbbell',30,6,'duration',null),
   (new.id,cat_fit,'Cardio','heart-pulse',20,7,'duration',null),
   (new.id,cat_fit,'Strength Training','biceps-flexed',25,8,'duration',null),
   (new.id,cat_need,'Fruits','cherry',15,9,'boolean',null),
   (new.id,cat_need,'Green Food','salad',15,10,'boolean',null),
   (new.id,cat_need,'10,000 Steps','footprints',30,11,'numeric',10000);
  return new;
end $$;
create trigger trg_bootstrap_user after insert on auth.users
  for each row execute function public.bootstrap_user();

-- ---------- XP ENGINE ----------
-- Extend the level table on demand using the configurable growth curve.
create or replace function public.ensure_levels(p_user uuid, p_total_xp int) returns void
language plpgsql security definer set search_path = public as $$
declare mx int; last_req int; prev_req int; diff int; g int;
begin
  select level, xp_required into mx, last_req from levels where user_id=p_user order by level desc limit 1;
  select xp_required into prev_req from levels where user_id=p_user and level=mx-1;
  select level_growth into g from user_settings where user_id=p_user;
  diff := coalesce(last_req - prev_req, 100);
  while last_req <= p_total_xp loop
    diff := diff + g; last_req := last_req + diff; mx := mx + 1;
    insert into levels(user_id, level, xp_required, title)
      values (p_user, mx, last_req, 'Legend ' || (mx-9)::text);
  end loop;
end $$;

create or replace function public.recompute_player(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare total int;
begin
  select coalesce(sum(amount),0) into total from xp_transactions where user_id=p_user;
  perform ensure_levels(p_user, total);
  update player_stats set total_xp = total,
    current_level = (select max(level) from levels where user_id=p_user and xp_required <= total)
  where user_id = p_user;
end $$;

-- Idempotent reconciliation: expected XP for an entry vs. what's already been ledgered.
-- Calling this any number of times yields the same ledger. Edits/deletes emit a reversal.
create or replace function public.sync_entry_xp(p_entry uuid) returns int
language plpgsql security definer set search_path = public as $$
declare e habit_entries; expected int; booked int; delta int; h habits;
begin
  select * into e from habit_entries where id = p_entry and user_id = auth.uid();
  if not found then raise exception 'Entry not found'; end if;

  if e.completed and e.deleted_at is null then
    select * into h from habits where id = e.habit_id;
    -- snapshot the reward the first time; later rule changes don't rewrite history
    if e.xp_snapshot = 0 then
      update habit_entries set xp_snapshot = h.xp_reward where id = e.id;
      e.xp_snapshot := h.xp_reward;
    end if;
    expected := e.xp_snapshot;
  else
    expected := 0;
  end if;

  select coalesce(sum(amount),0) into booked from xp_transactions
    where user_id = e.user_id and source_type='habit_entry' and source_id = e.id;
  delta := expected - booked;

  if delta <> 0 then
    insert into xp_transactions(user_id, amount, source_type, source_id, reason, entry_date)
    values (e.user_id, delta, 'habit_entry', e.id,
            case when delta > 0 then 'Completed: ' else 'Reversed: ' end || e.habit_name_snapshot,
            e.entry_date);
    perform recompute_player(e.user_id);
  end if;
  return delta;
end $$;

-- Single entry point for the UI: upsert an entry and reconcile XP atomically.
create or replace function public.set_habit_entry(
  p_habit uuid, p_date date, p_completed boolean, p_value numeric default null,
  p_details jsonb default '{}'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h habits; e_id uuid; before_level int; after_level int; delta int; st player_stats;
begin
  select * into h from habits where id = p_habit and user_id = auth.uid();
  if not found then raise exception 'Habit not found'; end if;
  select current_level into before_level from player_stats where user_id = auth.uid();

  insert into habit_entries(user_id, habit_id, entry_date, habit_name_snapshot, completed,
                            value, completed_at, details)
  values (auth.uid(), p_habit, p_date, h.name, p_completed, p_value,
          case when p_completed then now() end, p_details)
  on conflict (user_id, habit_id, entry_date) do update set
    completed = excluded.completed, value = excluded.value, details = excluded.details,
    completed_at = case when excluded.completed then coalesce(habit_entries.completed_at, now()) end,
    deleted_at = null
  returning id into e_id;

  delta := sync_entry_xp(e_id);
  select * into st from player_stats where user_id = auth.uid();
  return jsonb_build_object('entry_id', e_id, 'xp_delta', delta, 'total_xp', st.total_xp,
    'level', st.current_level, 'leveled_up', st.current_level > before_level);
end $$;

revoke all on function public.sync_entry_xp(uuid), public.set_habit_entry(uuid,date,boolean,numeric,jsonb),
  public.recompute_player(uuid), public.ensure_levels(uuid,int) from public, anon;
grant execute on function public.sync_entry_xp(uuid), public.set_habit_entry(uuid,date,boolean,numeric,jsonb) to authenticated;
-- recompute_player / ensure_levels are internal: callable only from the definer functions above.
