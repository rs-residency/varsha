-- LIFEQUEST • Migration 0002 • streaks, quests, achievements, daily summaries, storage, level tools

-- ---------- extra columns ----------
alter table public.habits add column if not exists key text;
alter table public.habits add column if not exists rest_exempt boolean not null default false;
alter table public.user_settings add column if not exists streak_min_pct int not null default 70;
alter table public.user_settings add column if not exists streak_rewards jsonb not null default '{"7":50,"14":100,"30":250,"60":500,"100":1000}';
alter table public.user_settings add column if not exists seeded boolean not null default false;

create or replace function public.slugify(t text) returns text language sql immutable as
$$ select trim(both '-' from regexp_replace(lower(t),'[^a-z0-9]+','-','g')) $$;

-- stable key per habit (survives renames; achievements/quests reference it)
create or replace function public.habit_defaults() returns trigger language plpgsql as $$
begin
  if new.key is null then
    new.key := slugify(new.name);
    if exists (select 1 from habits where user_id=new.user_id and key=new.key) then
      new.key := new.key || '-' || substr(gen_random_uuid()::text,1,4);
    end if;
  end if;
  if new.key in ('gym','cardio','strength-training') then new.rest_exempt := true; end if;
  return new;
end $$;
drop trigger if exists trg_habit_defaults on public.habits;
create trigger trg_habit_defaults before insert on public.habits
  for each row execute function public.habit_defaults();

update public.habits set key = slugify(name) where key is null;
update public.habits set rest_exempt = true where key in ('gym','cardio','strength-training');
create unique index if not exists habits_user_key on public.habits(user_id, key);

-- ---------- storage (photos, avatars, backgrounds) ----------
insert into storage.buckets(id, name, public) values ('lifequest','lifequest',false) on conflict (id) do nothing;
drop policy if exists lq_owner_all on storage.objects;
create policy lq_owner_all on storage.objects for all to authenticated
  using (bucket_id='lifequest' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id='lifequest' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- helpers ----------
create or replace function public.rank_for(p_pct numeric, p_thr jsonb) returns text
language sql immutable as $$
  select case when p_pct >= (p_thr->>'S')::numeric then 'S' when p_pct >= (p_thr->>'A')::numeric then 'A'
              when p_pct >= (p_thr->>'B')::numeric then 'B' when p_pct >= (p_thr->>'C')::numeric then 'C' else 'D' end $$;

-- Rebuild the daily summary for one date from real entries. Rest days drop fitness habits from the denominator.
create or replace function public.refresh_day(p_user uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare rest boolean; total int; done int; pct numeric; thr jsonb; xp int;
begin
  select rank_thresholds into thr from user_settings where user_id = p_user;
  select exists(select 1 from habit_entries where user_id=p_user and entry_date=p_date
                and deleted_at is null and details->>'rest_day' = 'true') into rest;
  with el as (
    select h.id from habits h
    where h.user_id = p_user and coalesce(h.frequency->>'type','daily') = 'daily'
      and (h.archived_at is null or h.archived_at::date > p_date)
      and not (rest and h.rest_exempt)
      and (h.created_at::date <= p_date
           or exists (select 1 from habit_entries x where x.habit_id=h.id and x.entry_date=p_date))
  )
  select (select count(*) from el),
         (select count(*) from habit_entries e where e.user_id=p_user and e.entry_date=p_date
            and e.completed and e.deleted_at is null and e.habit_id in (select id from el))
  into total, done;
  pct := case when total = 0 then 0 else round(done * 100.0 / total, 2) end;
  select coalesce(sum(amount),0) into xp from xp_transactions where user_id=p_user and entry_date=p_date;
  insert into daily_summaries(user_id, summary_date, completion_pct, xp_earned, rank, quests_completed, quests_total)
  values (p_user, p_date, pct, xp, rank_for(pct, thr), done, total)
  on conflict (user_id, summary_date) do update set completion_pct=excluded.completion_pct,
    xp_earned=excluded.xp_earned, rank=excluded.rank,
    quests_completed=excluded.quests_completed, quests_total=excluded.quests_total;
end $$;

-- Overall streak (days at/above the configured % count; configured rest days never break it) + milestone XP.
create or replace function public.refresh_streak(p_user uuid, p_today date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s user_settings; d date := p_today; cnt int := 0; lim int := 0; sm daily_summaries;
        k text; v text; hit int[] := '{}'; longest int;
begin
  select * into s from user_settings where user_id = p_user;
  while lim < 800 loop
    select * into sm from daily_summaries where user_id=p_user and summary_date=d;
    if found and sm.completion_pct >= s.streak_min_pct then cnt := cnt + 1;
    elsif extract(dow from d)::int = any(s.rest_days) then null;
    elsif d = p_today then null;
    else exit; end if;
    d := d - 1; lim := lim + 1;
  end loop;

  select greatest(longest_streak, cnt) into longest from player_stats where user_id = p_user;
  update player_stats set current_streak = cnt, longest_streak = longest where user_id = p_user;
  update streaks set current_count=cnt, longest_count=greatest(longest_count,cnt), last_date=p_today
    where user_id=p_user and habit_id is null;
  if not found then
    insert into streaks(user_id, habit_id, current_count, longest_count, last_date) values (p_user, null, cnt, cnt, p_today);
  end if;

  for k, v in select * from jsonb_each_text(s.streak_rewards) loop
    if cnt >= k::int then
      insert into xp_transactions(user_id, amount, source_type, source_key, reason)
      values (p_user, v::int, 'streak_milestone', 'streak:' || k, k || '-day streak bonus')
      on conflict (user_id, source_type, source_key) where source_key is not null do nothing;
      if found then hit := hit || k::int; end if;
    end if;
  end loop;
  return jsonb_build_object('streak', cnt, 'milestones', to_jsonb(hit));
end $$;

create or replace function public.refresh_habit_streak(p_user uuid, p_habit uuid, p_today date) returns void
language plpgsql security definer set search_path = public as $$
declare d date := p_today; cnt int := 0; lim int := 0; ok boolean;
begin
  while lim < 800 loop
    select exists(select 1 from habit_entries where user_id=p_user and habit_id=p_habit
                  and entry_date=d and completed and deleted_at is null) into ok;
    if ok then cnt := cnt + 1; elsif d = p_today then null; else exit; end if;
    d := d - 1; lim := lim + 1;
  end loop;
  update streaks set current_count=cnt, longest_count=greatest(longest_count,cnt), last_date=p_today
    where user_id=p_user and habit_id=p_habit;
  if not found then
    insert into streaks(user_id, habit_id, current_count, longest_count, last_date) values (p_user,p_habit,cnt,cnt,p_today);
  end if;
end $$;

-- ---------- achievements ----------
create or replace function public.achievement_value(p_user uuid, r jsonb) returns numeric
language plpgsql security definer set search_path = public stable as $$
declare t text := r->>'type'; hk text := r->>'habit'; v numeric := 0;
begin
  if t = 'habit_total' then
    select count(*) into v from habit_entries e join habits h on h.id=e.habit_id
      where e.user_id=p_user and e.completed and e.deleted_at is null and h.key=hk;
  elsif t = 'habit_run' then
    select coalesce(max(c),0) into v from (
      select count(*) c from (
        select e.entry_date - (row_number() over (order by e.entry_date))::int as g
        from habit_entries e join habits h on h.id=e.habit_id
        where e.user_id=p_user and e.completed and e.deleted_at is null and h.key=hk) x group by g) y;
  elsif t = 'perfect_run' then
    select coalesce(max(c),0) into v from (
      select count(*) c from (
        select summary_date - (row_number() over (order by summary_date))::int as g
        from daily_summaries where user_id=p_user and completion_pct >= 100) x group by g) y;
  elsif t = 'total_completed' then
    select count(*) into v from habit_entries where user_id=p_user and completed and deleted_at is null;
  elsif t = 'overall_streak' then
    select longest_streak into v from player_stats where user_id=p_user;
  elsif t = 'level' then
    select current_level into v from player_stats where user_id=p_user;
  elsif t = 'total_xp' then
    select total_xp into v from player_stats where user_id=p_user;
  end if;
  return coalesce(v,0);
end $$;

create or replace function public.refresh_achievements(p_user uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare a achievements; names text[] := '{}'; pass int; fresh boolean;
begin
  for pass in 1..3 loop
    fresh := false;
    for a in select x.* from achievements x
             where x.user_id = p_user and not exists
               (select 1 from unlocked_achievements u where u.achievement_id = x.id) loop
      if achievement_value(p_user, a.rule) >= coalesce((a.rule->>'count')::numeric, 1) then
        insert into unlocked_achievements(user_id, achievement_id) values (p_user, a.id)
          on conflict (user_id, achievement_id) do nothing;
        if found then
          if a.xp_reward > 0 then
            insert into xp_transactions(user_id, amount, source_type, source_id, source_key, reason)
            values (p_user, a.xp_reward, 'achievement', a.id, 'achievement:' || a.id, 'Achievement: ' || a.name)
            on conflict (user_id, source_type, source_key) where source_key is not null do nothing;
          end if;
          names := names || a.name; fresh := true;
        end if;
      end if;
    end loop;
    exit when not fresh;
    perform recompute_player(p_user);   -- new XP may unlock level/xp achievements on the next pass
  end loop;
  return names;
end $$;

create or replace function public.achievement_progress() returns table(achievement_id uuid, value numeric, target numeric)
language sql security definer set search_path = public stable as $$
  select a.id, achievement_value(auth.uid(), a.rule), coalesce((a.rule->>'count')::numeric, 1)
  from achievements a where a.user_id = auth.uid() $$;

-- ---------- quests ----------
create or replace function public.refresh_quests(p_user uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare q quests; ps date; pe date; prog numeric; tgt numeric; r jsonb;
begin
  for q in select * from quests where user_id = p_user and active loop
    r := q.rule;
    if q.period = 'daily' then ps := p_date; pe := p_date;
    elsif q.period = 'weekly' then ps := date_trunc('week', p_date)::date; pe := ps + 6;
    elsif q.period = 'monthly' then ps := date_trunc('month', p_date)::date; pe := (ps + interval '1 month - 1 day')::date;
    else ps := coalesce((r->>'start')::date, p_date); pe := coalesce((r->>'end')::date, p_date);
    end if;
    continue when p_date < ps or p_date > pe;
    tgt := coalesce((r->>'target')::numeric, 1);
    prog := 0;
    case r->>'metric'
      when 'habit_count' then
        select count(*) into prog from habit_entries e join habits h on h.id=e.habit_id
          where e.user_id=p_user and h.key=r->>'habit' and e.completed and e.deleted_at is null and e.entry_date between ps and pe;
      when 'habit_sum' then
        select coalesce(sum(e.value),0) into prog from habit_entries e join habits h on h.id=e.habit_id
          where e.user_id=p_user and h.key=r->>'habit' and e.deleted_at is null and e.entry_date between ps and pe;
      when 'days_pct' then
        select count(*) into prog from daily_summaries where user_id=p_user and summary_date between ps and pe
          and completion_pct >= coalesce((r->>'min_pct')::numeric, 100);
      when 'total_count' then
        select count(*) into prog from habit_entries where user_id=p_user and completed and deleted_at is null and entry_date between ps and pe;
      else prog := 0;
    end case;
    insert into quest_progress(user_id, quest_id, period_start, period_end, progress, completed_at)
    values (p_user, q.id, ps, pe, prog, case when prog >= tgt then now() end)
    on conflict (user_id, quest_id, period_start) do update set
      progress = excluded.progress, period_end = excluded.period_end,
      completed_at = case when quest_progress.claimed_at is not null then quest_progress.completed_at
                          when excluded.progress >= tgt then coalesce(quest_progress.completed_at, now())
                          else null end;
  end loop;
end $$;

create or replace function public.claim_quest(p_progress uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare qp quest_progress; q quests; before_level int; st player_stats; names text[];
begin
  select * into qp from quest_progress where id = p_progress and user_id = auth.uid() for update;
  if not found then raise exception 'Quest progress not found'; end if;
  if qp.completed_at is null then raise exception 'Quest not completed yet'; end if;
  if qp.claimed_at is not null then raise exception 'Reward already claimed'; end if;
  select * into q from quests where id = qp.quest_id;
  select current_level into before_level from player_stats where user_id = auth.uid();
  insert into xp_transactions(user_id, amount, source_type, source_id, source_key, reason)
  values (auth.uid(), q.xp_reward, 'quest', q.id, 'quest:' || qp.id, 'Quest: ' || q.title)
  on conflict (user_id, source_type, source_key) where source_key is not null do nothing;
  update quest_progress set claimed_at = now() where id = qp.id;
  perform recompute_player(auth.uid());
  names := refresh_achievements(auth.uid());
  perform recompute_player(auth.uid());
  select * into st from player_stats where user_id = auth.uid();
  return jsonb_build_object('xp', q.xp_reward, 'total_xp', st.total_xp, 'level', st.current_level,
    'old_level', before_level, 'leveled_up', st.current_level > before_level, 'unlocked', to_jsonb(names));
end $$;

-- ---------- main entry point (replaces the 0001 version) ----------
drop function if exists public.set_habit_entry(uuid, date, boolean, numeric, jsonb);
create or replace function public.set_habit_entry(
  p_habit uuid, p_date date, p_completed boolean default null, p_value numeric default null,
  p_details jsonb default '{}', p_today date default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h habits; e_id uuid; old_level int; delta int; st player_stats; comp boolean;
        today date := coalesce(p_today, current_date); sres jsonb; names text[];
begin
  select * into h from habits where id = p_habit and user_id = auth.uid();
  if not found then raise exception 'Habit not found'; end if;
  comp := coalesce(p_completed, false);
  if h.tracking_type = 'numeric' and h.target_value is not null and p_value is not null then
    comp := p_value >= h.target_value;           -- steps etc. complete only when the target is met
  end if;
  select current_level into old_level from player_stats where user_id = auth.uid();

  insert into habit_entries(user_id, habit_id, entry_date, habit_name_snapshot, completed, value, completed_at, details)
  values (auth.uid(), p_habit, p_date, h.name, comp, p_value, case when comp then now() end, coalesce(p_details,'{}'))
  on conflict (user_id, habit_id, entry_date) do update set
    completed = excluded.completed, value = excluded.value, details = excluded.details,
    completed_at = case when excluded.completed then coalesce(habit_entries.completed_at, now()) end,
    xp_snapshot = case when excluded.completed then habit_entries.xp_snapshot else 0 end,
    deleted_at = null
  returning id into e_id;

  delta := sync_entry_xp(e_id);
  perform refresh_day(auth.uid(), p_date);
  perform refresh_habit_streak(auth.uid(), p_habit, today);
  sres := refresh_streak(auth.uid(), today);
  perform recompute_player(auth.uid());
  names := refresh_achievements(auth.uid());
  perform refresh_quests(auth.uid(), p_date);
  perform refresh_quests(auth.uid(), today);
  perform recompute_player(auth.uid());
  perform refresh_day(auth.uid(), p_date);      -- pick up final XP totals
  select * into st from player_stats where user_id = auth.uid();
  return jsonb_build_object('entry_id', e_id, 'completed', comp, 'xp_delta', delta, 'total_xp', st.total_xp,
    'level', st.current_level, 'old_level', old_level, 'leveled_up', st.current_level > old_level,
    'unlocked', to_jsonb(names), 'milestones', sres->'milestones', 'streak', st.current_streak);
end $$;

-- Called on app load: rolls quest periods / streak forward without needing any entry.
create or replace function public.sync_progress(p_today date default null) returns void
language plpgsql security definer set search_path = public as $$
declare today date := coalesce(p_today, current_date);
begin
  perform refresh_day(auth.uid(), today);
  perform refresh_streak(auth.uid(), today);
  perform recompute_player(auth.uid());
  perform refresh_achievements(auth.uid());
  perform refresh_quests(auth.uid(), today);
  perform recompute_player(auth.uid());
end $$;

-- ---------- first-run seed: achievements + quests ----------
create or replace function public.ensure_seed() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null or (select seeded from user_settings where user_id = u) then return; end if;
  insert into achievements(user_id, code, name, description, category, icon, hidden, rule, xp_reward) values
   (u,'first-steps','First Steps','Complete your first quest','Special','sparkles',false,'{"type":"total_completed","count":1}',10),
   (u,'early-riser','Early Riser','Complete breakfast 7 days in a row','Nutrition','sunrise',false,'{"type":"habit_run","habit":"breakfast","count":7}',50),
   (u,'fitness-warrior','Fitness Warrior','Complete 10 gym sessions','Fitness','dumbbell',false,'{"type":"habit_total","habit":"gym","count":10}',75),
   (u,'iron-will','Iron Will','Complete 30 gym sessions','Fitness','shield',false,'{"type":"habit_total","habit":"gym","count":30}',200),
   (u,'fruit-master','Fruit Master','Complete 30 fruit quests','Nutrition','cherry',false,'{"type":"habit_total","habit":"fruits","count":30}',100),
   (u,'green-hero','Green Hero','Complete 30 green food quests','Nutrition','salad',false,'{"type":"habit_total","habit":"green-food","count":30}',100),
   (u,'step-legend','Step Legend','Hit 10,000 steps 7 days in a row','Steps','footprints',false,'{"type":"habit_run","habit":"10-000-steps","count":7}',150),
   (u,'consistency-king','Consistency King','Maintain a 30-day streak','Consistency','crown',false,'{"type":"overall_streak","count":30}',300),
   (u,'perfect-week','Perfect Week','Complete every daily quest for 7 days in a row','Daily discipline','star',false,'{"type":"perfect_run","count":7}',200),
   (u,'level-10','Level 10 Legend','Reach level 10','XP milestones','trophy',false,'{"type":"level","count":10}',500),
   (u,'flawless-day','Flawless Day','Complete every quest in one day','Daily discipline','gem',true,'{"type":"perfect_run","count":1}',25),
   (u,'centurion','Centurion','Complete 500 quests in total','Special','medal',true,'{"type":"total_completed","count":500}',250),
   (u,'xp-hoarder','XP Hoarder','Earn 5,000 total XP','XP milestones','zap',true,'{"type":"total_xp","count":5000}',0)
  on conflict (user_id, code) do nothing;
  insert into quests(user_id, title, description, period, difficulty, rule, xp_reward) values
   (u,'Perfect Day','Complete every daily quest today','daily','hard','{"metric":"days_pct","min_pct":100,"target":1}',50),
   (u,'Gym Regular','Complete the gym 5 times this week','weekly','normal','{"metric":"habit_count","habit":"gym","target":5}',100),
   (u,'Step Master','Reach your step goal on 5 days this week','weekly','normal','{"metric":"habit_count","habit":"10-000-steps","target":5}',100),
   (u,'Fruit Every Day','Eat fruit every day this week','weekly','normal','{"metric":"habit_count","habit":"fruits","target":7}',75),
   (u,'Six Strong Days','Score 90%+ on 6 days this week','weekly','hard','{"metric":"days_pct","min_pct":90,"target":6}',150),
   (u,'Iron Month','Complete 20 gym sessions this month','monthly','hard','{"metric":"habit_count","habit":"gym","target":20}',250),
   (u,'Step Marathon','Walk 250,000 steps this month','monthly','hard','{"metric":"habit_sum","habit":"10-000-steps","target":250000}',200),
   (u,'Discipline Month','Score 90%+ on 25 days this month','monthly','epic','{"metric":"days_pct","min_pct":90,"target":25}',300);
  update user_settings set seeded = true where user_id = u;
end $$;

-- ---------- level tools ----------
create or replace function public.rebuild_levels(p_base int, p_growth int) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); titles jsonb; mx int;
begin
  if p_base < 1 or p_growth < 0 then raise exception 'Invalid curve'; end if;
  select coalesce(jsonb_object_agg(level::text, title), '{}'), greatest(max(level), 10) into titles, mx from levels where user_id = u;
  delete from levels where user_id = u;
  insert into levels(user_id, level, xp_required, title)
  select u, l, p_base*(l-1) + p_growth*(l-1)*(l-2)/2, coalesce(titles->>l::text, 'Legend ' || (l-9))
  from generate_series(1, mx) l;
  update user_settings set level_growth = p_growth where user_id = u;
  perform recompute_player(u);
end $$;

create or replace function public.set_level_title(p_level int, p_title text) returns void
language sql security definer set search_path = public as $$
  update levels set title = p_title where user_id = auth.uid() and level = p_level $$;

-- ---------- private registration control (first account only) ----------
create or replace function public.get_private_registration() returns boolean
language sql security definer set search_path = public stable as $$ select private_registration from app_config $$;
create or replace function public.set_private_registration(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from (select id from auth.users order by created_at limit 1) then
    raise exception 'Only the owner account can change this';
  end if;
  update app_config set private_registration = p_on;
end $$;

-- ---------- privileges ----------
revoke all on function public.sync_entry_xp(uuid), public.recompute_player(uuid), public.ensure_levels(uuid,int),
  public.refresh_day(uuid,date), public.refresh_streak(uuid,date), public.refresh_habit_streak(uuid,uuid,date),
  public.achievement_value(uuid,jsonb), public.refresh_achievements(uuid), public.refresh_quests(uuid,date)
  from public, anon, authenticated;
revoke all on function public.set_habit_entry(uuid,date,boolean,numeric,jsonb,date), public.sync_progress(date),
  public.claim_quest(uuid), public.ensure_seed(), public.rebuild_levels(int,int), public.set_level_title(int,text),
  public.achievement_progress(), public.get_private_registration(), public.set_private_registration(boolean)
  from public, anon;
grant execute on function public.set_habit_entry(uuid,date,boolean,numeric,jsonb,date), public.sync_progress(date),
  public.claim_quest(uuid), public.ensure_seed(), public.rebuild_levels(int,int), public.set_level_title(int,text),
  public.achievement_progress(), public.get_private_registration(), public.set_private_registration(boolean)
  to authenticated;
