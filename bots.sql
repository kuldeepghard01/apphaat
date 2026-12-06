-- ============ AppHaat: AI automation or bot as a third type of listing ============

-- 1. Allow the new type 'bot' (the old rules are removed first, then put back with 'bot' added)
do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.listings'::regclass, 'public.demands'::regclass)
      and pg_get_constraintdef(oid) like '%website%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
alter table public.listings add constraint listings_type_check check (type in ('app','website','bot'));
alter table public.listings add constraint listings_platform_check check (platform in ('website','android','ios','cross','bot'));
alter table public.demands add constraint demands_type_check check (type in ('any','website','android','ios','bot'));

-- 2. Sellers of bots also get told when a buyer wants a bot
create or replace function public.fire_demand_matches() returns trigger
language plpgsql security definer set search_path = public as $$
declare rate numeric; r record;
begin
  select coalesce((select value::numeric from public.settings where key = 'usd_inr'), 88) into rate;
  for r in
    select l.owner_id, (array_agg(l.id order by l.created_at desc))[1] as lid
    from public.listings l
    where l.status = 'approved' and l.owner_id <> new.user_id
      and (new.type = 'any'
           or (new.type = 'website' and l.type = 'website')
           or (new.type = 'bot' and l.type = 'bot')
           or (new.type in ('android','ios') and l.type = 'app' and (l.platform = new.type or l.platform = 'cross')))
      and (new.category is null or l.category = new.category)
      and (case when l.currency = new.currency then l.price
                when l.currency = 'USD' then l.price * rate
                else l.price / rate end) <= new.budget_max
      and (new.keywords is null or exists (
            select 1 from unnest(string_to_array(lower(new.keywords), ',')) k
            where trim(k) <> '' and lower(l.title || ' ' || coalesce(l.description, '') || ' ' || coalesce(l.category, '')) like '%' || trim(k) || '%'))
    group by l.owner_id
  loop
    perform public.push_notice(r.owner_id, 'demand', 'A buyer wants something like your listing', new.title, r.lid);
  end loop;
  return new;
end; $$;
