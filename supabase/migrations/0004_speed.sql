-- LIFEQUEST • Migration 0004 • speed: one round trip per action, set-based streaks, batch entries

-- Overall streak in ONE query (was a per-day loop). Same rules: days >= streak_min_pct count,
-- configured rest days never break it, and today being unfinished never breaks it.
create or replace function public.refresh_streak(p_user uuid, p_today date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s user_settings; cnt int; k text; v text; hit int[] := '{}'; longest int;
begin
  select * into s from user_settings where user_id = p_user;
  with d as (select gs::date as day from generate_series(p_today - 800, p_today, interval '1 day') gs),
  x as (select d.day, coalesce(sm.completion_pct >= s.streak_min_pct, false) as q,
               (extract(dow from d.day)::int = any(s.rest_days)) as rest
        from d left join daily_summaries sm on sm.user_id = p_user and sm.summary_date = d.day),
  lb as (select coalesce(max(day), p_today - 801) as b from x where not q and not rest and day <> p_today)
  select count(*) into cnt from x, lb where x.day > lb.b and x.q;

  select greatest(longest_streak, cnt) into longest from player_stats where user_id = p_user;
  update player_stats set current_streak = cnt, longest_streak = longest where user_id = p_user;
  update streaks set current_count=cnt, longest_count=greatest(longest_count,cnt), last_date=p_today where user_id=p_user and habit_id is null;
  if not found then insert into streaks(user_id, habit_id, current_count, longest_count, last_date) values (p_user, null, cnt, cnt, p_today); end if;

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
declare cnt int;
begin
  with d as (select gs::date as day from generate_series(p_today - 800, p_today, interval '1 day') gs),
  x as (select d.day, exists(select 1 from habit_entries e where e.user_id=p_user and e.habit_id=p_habit and e.entry_date=d.day and e.completed and e.deleted_at is null) as q from d),
  lb as (select coalesce(max(day), p_today - 801) as b from x where not q and day <> p_today)
  select count(*) into cnt from x, lb where x.day > lb.b and x.q;
  update streaks set current_count=cnt, longest_count=greatest(longest_count,cnt), last_date=p_today where user_id=p_user and habit_id=p_habit;
  if not found then insert into streaks(user_id, habit_id, current_count, longest_count, last_date) values (p_user,p_habit,cnt,cnt,p_today); end if;
end $$;
revoke all on function public.refresh_streak(uuid,date), public.refresh_habit_streak(uuid,uuid,date) from public, anon, authenticated;

-- Batch entry point: several entries (e.g. gym + cardio + strength) = one round trip and ONE refresh pass.
-- items: [{"habit":uuid,"date":"YYYY-MM-DD","completed":bool|null,"value":num|null,"details":{}}]
create or replace function public.set_habit_entries(p_items jsonb, p_today date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; h habits; e_id uuid; comp boolean; d date; old_level int; st player_stats; delta int := 0;
        today date := coalesce(p_today, current_date); sres jsonb; names text[]; dates date[] := '{}'; hab uuid[] := '{}'; first_id uuid; v numeric;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then raise exception 'Invalid items'; end if;
  select current_level into old_level from player_stats where user_id = auth.uid();
  for it in select * from jsonb_array_elements(p_items) loop
    select * into h from habits where id = (it->>'habit')::uuid and user_id = auth.uid();
    if not found then raise exception 'Habit not found'; end if;
    d := (it->>'date')::date; v := nullif(it->>'value','')::numeric; comp := coalesce((it->>'completed')::boolean, false);
    if h.tracking_type = 'numeric' and h.target_value is not null and v is not null then comp := v >= h.target_value; end if;
    insert into habit_entries(user_id, habit_id, entry_date, habit_name_snapshot, completed, value, completed_at, details)
    values (auth.uid(), h.id, d, h.name, comp, v, case when comp then now() end, coalesce(it->'details','{}'))
    on conflict (user_id, habit_id, entry_date) do update set
      completed = excluded.completed, value = excluded.value, details = excluded.details,
      completed_at = case when excluded.completed then coalesce(habit_entries.completed_at, now()) end,
      xp_snapshot = case when excluded.completed then habit_entries.xp_snapshot else 0 end, deleted_at = null
    returning id into e_id;
    first_id := coalesce(first_id, e_id);
    delta := delta + sync_entry_xp(e_id);
    if not d = any(dates) then dates := dates || d; end if;
    if not h.id = any(hab) then hab := hab || h.id; end if;
  end loop;
  foreach d in array dates loop perform refresh_day(auth.uid(), d); end loop;
  foreach e_id in array hab loop perform refresh_habit_streak(auth.uid(), e_id, today); end loop;
  sres := refresh_streak(auth.uid(), today);
  perform recompute_player(auth.uid());
  names := refresh_achievements(auth.uid());
  if not today = any(dates) then dates := dates || today; end if;
  foreach d in array dates loop perform refresh_quests(auth.uid(), d); end loop;
  perform recompute_player(auth.uid());
  select * into st from player_stats where user_id = auth.uid();
  return jsonb_build_object('entry_id', first_id, 'completed', comp, 'xp_delta', delta, 'total_xp', st.total_xp, 'level', st.current_level,
    'old_level', old_level, 'leveled_up', st.current_level > old_level, 'unlocked', to_jsonb(names), 'milestones', sres->'milestones', 'streak', st.current_streak);
end $$;

create or replace function public.set_habit_entry(p_habit uuid, p_date date, p_completed boolean default null, p_value numeric default null,
  p_details jsonb default '{}', p_today date default null) returns jsonb
language sql security definer set search_path = public as $$
  select public.set_habit_entries(jsonb_build_array(jsonb_build_object('habit', p_habit, 'date', p_date, 'completed', p_completed, 'value', p_value, 'details', coalesce(p_details,'{}'::jsonb))), p_today) $$;

-- pending-progress read used by the achievements page only (no longer part of app boot)
revoke all on function public.set_habit_entries(jsonb,date) from public, anon;
grant execute on function public.set_habit_entries(jsonb,date) to authenticated;
revoke all on function public.set_habit_entry(uuid,date,boolean,numeric,jsonb,date) from public, anon;
grant execute on function public.set_habit_entry(uuid,date,boolean,numeric,jsonb,date) to authenticated;
