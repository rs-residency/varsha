-- LIFEQUEST • Migration 0003 • avatar frames, results hour, richer quest metrics, extra seeded quests
alter table public.profiles add column if not exists avatar_frame text not null default 'none';
alter table public.user_settings add column if not exists results_hour int not null default 21 check (results_hour between 0 and 23);

-- refresh_quests with two more metrics:
--   category_days: days when every habit in rule.categories (names) and rule.habit_keys was completed
--   streak_run:    longest run of consecutive days inside the period at/above rule.min_pct
create or replace function public.refresh_quests(p_user uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare q quests; ps date; pe date; prog numeric; tgt numeric; r jsonb; cats text[]; keys text[];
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
    cats := array(select jsonb_array_elements_text(coalesce(r->'categories','[]'::jsonb)));
    keys := array(select jsonb_array_elements_text(coalesce(r->'habit_keys','[]'::jsonb)));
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
      when 'category_days' then
        select count(*) into prog from (
          select e.entry_date from habit_entries e
          where e.user_id=p_user and e.completed and e.deleted_at is null and e.entry_date between ps and pe
            and e.habit_id in (select h.id from habits h left join habit_categories c on c.id=h.category_id
                               where h.user_id=p_user and h.archived_at is null and (c.name = any(cats) or h.key = any(keys)))
          group by e.entry_date
          having count(*) >= (select count(*) from habits h left join habit_categories c on c.id=h.category_id
                               where h.user_id=p_user and h.archived_at is null and (c.name = any(cats) or h.key = any(keys)))
        ) x;
      when 'streak_run' then
        select coalesce(max(c),0) into prog from (
          select count(*) c from (
            select summary_date - (row_number() over (order by summary_date))::int as g
            from daily_summaries where user_id=p_user and summary_date between ps and pe
              and completion_pct >= coalesce((r->>'min_pct')::numeric, 70)) x group by g) y;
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
revoke all on function public.refresh_quests(uuid,date) from public, anon, authenticated;

-- the three quests from the brief that 0002 approximated
create or replace function public.seed_extra_quests(p_user uuid) returns void
language sql security definer set search_path = public as $$
  insert into quests(user_id, title, description, period, difficulty, rule, xp_reward)
  select p_user, v.title, v.descr, v.period, v.diff, v.rule::jsonb, v.xp
  from (values
    ('Full Plate','Complete all five meals on 6 days this week','weekly','normal','{"metric":"category_days","categories":["Meals"],"target":6}',120),
    ('Perfect Nutrition','Complete every meal, fruit and green food on 25 days this month','monthly','epic','{"metric":"category_days","categories":["Meals"],"habit_keys":["fruits","green-food"],"target":25}',300),
    ('Twenty-Day Run','Keep a 20-day habit streak inside this month','monthly','hard','{"metric":"streak_run","min_pct":70,"target":20}',250)
  ) v(title, descr, period, diff, rule, xp)
  where not exists (select 1 from quests q where q.user_id = p_user and q.title = v.title) $$;
revoke all on function public.seed_extra_quests(uuid) from public, anon, authenticated;

create or replace function public.seed_extra_on_seed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seeded and not coalesce(old.seeded, false) then perform seed_extra_quests(new.user_id); end if;
  return new;
end $$;
drop trigger if exists trg_seed_extra on public.user_settings;
create trigger trg_seed_extra after update of seeded on public.user_settings for each row execute function public.seed_extra_on_seed();

-- existing accounts
select public.seed_extra_quests(user_id) from public.user_settings where seeded;
