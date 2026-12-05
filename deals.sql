-- ============ AppHaat: Deal room (escrow handover) and 12% commission ============

-- 1. Settings: commission 12%, no account fee
insert into public.settings (key, value) values ('commission_pct', '12'), ('escrow_url', ''), ('inspect_days', '3'), ('payment_mode', 'escrow')
on conflict (key) do nothing;
insert into public.settings (key, value) values ('account_fee', '0')
on conflict (key) do update set value = '0';

-- 2. Everyone can list for free now
update public.profiles set is_paid = true where not is_paid;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, is_paid) values (new.id, new.email, true);
  return new;
end; $$;

-- 3. Deals and their timeline
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null unique references public.offers(id),
  listing_id uuid not null references public.listings(id),
  buyer_id uuid not null references auth.users(id),
  seller_id uuid not null references auth.users(id),
  title text not null, type text, platform text,
  price numeric not null check (price > 0),
  currency text not null,
  commission_pct numeric not null check (commission_pct >= 0 and commission_pct <= 50),
  commission numeric not null,
  seller_gets numeric not null,
  status text not null default 'awaiting_payment' check (status in
    ('awaiting_payment','payment_review','in_escrow','handed_over','payout_pending','completed','disputed','cancelled','refunded')),
  pay_ref text, paid_at timestamptz, escrow_at timestamptz,
  handover_note text, handed_at timestamptz, inspect_until timestamptz,
  buyer_ok_at timestamptz,
  payout_info text, payout_ref text, payout_at timestamptz,
  dispute_by uuid, dispute_reason text, dispute_at timestamptz,
  refund_ref text, admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists deals_one_active on public.deals (listing_id)
  where status not in ('completed','cancelled','refunded');
alter table public.deals enable row level security;
drop policy if exists "deal parties view" on public.deals;
create policy "deal parties view" on public.deals for select
  using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.deals from anon, authenticated;

create table if not exists public.deal_events (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  actor uuid, role text, kind text not null, note text,
  created_at timestamptz not null default now()
);
alter table public.deal_events enable row level security;
drop policy if exists "deal events view" on public.deal_events;
create policy "deal events view" on public.deal_events for select using (
  exists (select 1 from public.deals d where d.id = deal_id
          and (d.buyer_id = auth.uid() or d.seller_id = auth.uid() or public.is_admin())));
revoke insert, update, delete on public.deal_events from anon, authenticated;

-- 4. Helpers
create or replace function public._deal_log(did uuid, r text, k text, n text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.deal_events (deal_id, actor, role, kind, note) values (did, auth.uid(), r, k, left(n, 500));
  update public.deals set updated_at = now() where id = did;
end; $$;

create or replace function public._make_deal(oid uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare o record; l record; pct numeric; comm numeric; did uuid;
begin
  select id into did from public.deals where offer_id = oid;
  if found then return did; end if;
  select * into o from public.offers where id = oid;
  if not found or o.status <> 'accepted' then raise exception 'The offer is not accepted.'; end if;
  select * into l from public.listings where id = o.listing_id;
  if exists (select 1 from public.deals where listing_id = l.id and status not in ('completed','cancelled','refunded')) then
    raise exception 'There is already a deal in progress for this listing.';
  end if;
  select coalesce((select value::numeric from public.settings where key = 'commission_pct'), 12) into pct;
  pct := least(greatest(pct, 0), 50);
  comm := round(o.amount * pct / 100, 2);
  insert into public.deals (offer_id, listing_id, buyer_id, seller_id, title, type, platform, price, currency, commission_pct, commission, seller_gets)
    values (o.id, l.id, o.buyer_id, l.owner_id, l.title, l.type, l.platform, o.amount, o.currency, pct, comm, o.amount - comm)
    returning id into did;
  perform public._deal_log(did, 'system', 'agreed', 'Price agreed');
  update public.offers set status = 'rejected' where listing_id = l.id and id <> o.id and status in ('pending', 'accepted');
  perform public.push_notice(o.buyer_id, 'deal', 'Deal agreed. Next: pay into escrow', l.title, l.id);
  perform public.push_notice(l.owner_id, 'deal', 'Deal agreed. Waiting for the buyer''s payment', l.title, l.id);
  perform public.push_notice_admins('deal', 'New deal: create the escrow transaction', l.title, l.id);
  return did;
end; $$;

-- A deal starts by itself when an offer is accepted
create or replace function public.on_offer_accepted() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    perform public._make_deal(new.id);
  end if;
  return new;
end; $$;
drop trigger if exists offer_to_deal on public.offers;
create trigger offer_to_deal after update on public.offers for each row execute function public.on_offer_accepted();

-- 5. What people can do
create or replace function public.open_deal(oid uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare o record; sel uuid;
begin
  if auth.uid() is null then raise exception 'Please log in.'; end if;
  select * into o from public.offers where id = oid;
  if not found then raise exception 'Offer not found.'; end if;
  select owner_id into sel from public.listings where id = o.listing_id;
  if auth.uid() not in (o.buyer_id, sel) and not public.is_admin() then raise exception 'Not allowed.'; end if;
  return public._make_deal(oid);
end; $$;

create or replace function public.deal_pay(did uuid, ref text) returns void
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.deals where id = did for update;
  if not found or d.buyer_id <> auth.uid() then raise exception 'Not allowed.'; end if;
  if d.status <> 'awaiting_payment' then raise exception 'This step is already done.'; end if;
  if char_length(trim(coalesce(ref, ''))) < 4 then raise exception 'Enter the payment reference, for example the UTR or transaction ID.'; end if;
  update public.deals set status = 'payment_review', pay_ref = left(trim(ref), 120), paid_at = now() where id = did;
  perform public._deal_log(did, 'buyer', 'paid', ref);
  perform public.push_notice_admins('deal', 'Payment to confirm', d.title, d.listing_id);
  perform public.push_notice(d.seller_id, 'deal', 'The buyer says the payment was sent. We are checking it', d.title, d.listing_id);
end; $$;

create or replace function public.deal_payout_info(did uuid, info text) returns void
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.deals where id = did for update;
  if not found or d.seller_id <> auth.uid() then raise exception 'Not allowed.'; end if;
  if d.status in ('completed','cancelled','refunded') then raise exception 'This deal is closed.'; end if;
  update public.deals set payout_info = nullif(left(trim(coalesce(info, '')), 300), '') where id = did;
end; $$;

create or replace function public.deal_handover(did uuid, note text, payout text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d record; days int;
begin
  select * into d from public.deals where id = did for update;
  if not found or d.seller_id <> auth.uid() then raise exception 'Not allowed.'; end if;
  if d.status <> 'in_escrow' then raise exception 'You can hand over only after the payment is secured in escrow.'; end if;
  if char_length(trim(coalesce(note, ''))) < 10 then raise exception 'Write what you handed over (at least 10 letters).'; end if;
  select coalesce((select value::int from public.settings where key = 'inspect_days'), 3) into days;
  update public.deals set status = 'handed_over', handover_note = left(trim(note), 1000), handed_at = now(),
    inspect_until = now() + make_interval(days => greatest(days, 1)),
    payout_info = coalesce(nullif(left(trim(coalesce(payout, '')), 300), ''), payout_info)
  where id = did;
  perform public._deal_log(did, 'seller', 'handover', note);
  perform public.push_notice(d.buyer_id, 'deal', 'The seller handed over. Please check everything', d.title, d.listing_id);
end; $$;

create or replace function public.deal_accept(did uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.deals where id = did for update;
  if not found or d.buyer_id <> auth.uid() then raise exception 'Not allowed.'; end if;
  if d.status <> 'handed_over' then raise exception 'You can confirm only after the seller has handed over.'; end if;
  update public.deals set status = 'payout_pending', buyer_ok_at = now() where id = did;
  perform public._deal_log(did, 'buyer', 'accepted', null);
  perform public.push_notice(d.seller_id, 'deal', 'The buyer confirmed. Your payout is being prepared', d.title, d.listing_id);
  perform public.push_notice_admins('deal', 'Buyer confirmed. Pay the seller', d.title, d.listing_id);
end; $$;

create or replace function public.deal_dispute(did uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
declare d record; other uuid;
begin
  select * into d from public.deals where id = did for update;
  if not found or auth.uid() not in (d.buyer_id, d.seller_id) then raise exception 'Not allowed.'; end if;
  if d.status not in ('in_escrow','handed_over') then raise exception 'A problem can be raised only while the payment is in escrow.'; end if;
  if char_length(trim(coalesce(reason, ''))) < 10 then raise exception 'Describe the problem (at least 10 letters).'; end if;
  update public.deals set status = 'disputed', dispute_by = auth.uid(), dispute_reason = left(trim(reason), 1000), dispute_at = now() where id = did;
  perform public._deal_log(did, case when auth.uid() = d.buyer_id then 'buyer' else 'seller' end, 'dispute', reason);
  other := case when auth.uid() = d.buyer_id then d.seller_id else d.buyer_id end;
  perform public.push_notice(other, 'deal', 'A problem was raised on your deal. Our team will help', d.title, d.listing_id);
  perform public.push_notice_admins('deal', 'A deal needs your help', d.title, d.listing_id);
end; $$;

create or replace function public.deal_cancel(did uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.deals where id = did for update;
  if not found or auth.uid() not in (d.buyer_id, d.seller_id) then raise exception 'Not allowed.'; end if;
  if d.status <> 'awaiting_payment' then raise exception 'The deal can be cancelled only before the payment is made.'; end if;
  update public.deals set status = 'cancelled' where id = did;
  update public.offers set status = 'withdrawn' where id = d.offer_id;
  perform public._deal_log(did, case when auth.uid() = d.buyer_id then 'buyer' else 'seller' end, 'cancel', null);
  perform public.push_notice(case when auth.uid() = d.buyer_id then d.seller_id else d.buyer_id end, 'deal', 'The deal was cancelled', d.title, d.listing_id);
end; $$;

-- 6. Admin actions: confirm payment, pay the seller, refund, cancel, resume, note
create or replace function public.admin_deal(did uuid, act text, ref text default null, note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d record; l record;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select * into d from public.deals where id = did for update;
  if not found then raise exception 'Deal not found.'; end if;

  if act = 'confirm_pay' then
    if d.status not in ('awaiting_payment','payment_review') then raise exception 'Payment is already confirmed or the deal is closed.'; end if;
    update public.deals set status = 'in_escrow', escrow_at = now() where id = did;
    perform public._deal_log(did, 'admin', 'escrow', note);
    perform public.push_notice(d.seller_id, 'deal', 'Payment is secured. Please hand over now', d.title, d.listing_id);
    perform public.push_notice(d.buyer_id, 'deal', 'Your payment is secured in escrow', d.title, d.listing_id);

  elsif act = 'payout' then
    if d.status not in ('payout_pending','disputed') then raise exception 'The buyer has not confirmed yet.'; end if;
    if char_length(trim(coalesce(ref, ''))) < 3 then raise exception 'Enter the payout reference.'; end if;
    update public.deals set status = 'completed', payout_ref = left(trim(ref), 120), payout_at = now(),
      admin_note = coalesce(nullif(left(note, 500), ''), admin_note) where id = did;
    select * into l from public.listings where id = d.listing_id;
    if not exists (select 1 from public.sales where offer_id = d.offer_id) then
      insert into public.sales (listing_id, offer_id, seller_id, buyer_id, price, currency, asking_price, title, icon_url, type, platform, category)
        values (l.id, d.offer_id, d.seller_id, d.buyer_id, d.price, d.currency, l.price, l.title, l.icon_url, l.type, l.platform, l.category);
    end if;
    perform set_config('apphaat.bypass', '1', true);
    update public.listings set status = 'sold' where id = l.id;
    perform set_config('apphaat.bypass', '', true);
    perform public._deal_log(did, 'admin', 'payout', ref);
    perform public.push_notice(d.seller_id, 'deal', 'Deal completed. Your payout was sent', d.title, d.listing_id);
    perform public.push_notice(d.buyer_id, 'deal', 'Deal completed. Congratulations!', d.title, d.listing_id);

  elsif act = 'refund' then
    if d.status not in ('payment_review','in_escrow','handed_over','disputed','payout_pending') then raise exception 'Nothing to refund.'; end if;
    if char_length(trim(coalesce(ref, ''))) < 3 then raise exception 'Enter the refund reference.'; end if;
    update public.deals set status = 'refunded', refund_ref = left(trim(ref), 120), admin_note = coalesce(nullif(left(note, 500), ''), admin_note) where id = did;
    update public.offers set status = 'withdrawn' where id = d.offer_id;
    perform public._deal_log(did, 'admin', 'refund', ref);
    perform public.push_notice(d.buyer_id, 'deal', 'Your payment was refunded', d.title, d.listing_id);
    perform public.push_notice(d.seller_id, 'deal', 'The deal ended and the buyer was refunded', d.title, d.listing_id);

  elsif act = 'cancel' then
    if d.status not in ('awaiting_payment','payment_review') then raise exception 'Only a deal without secured payment can be cancelled.'; end if;
    update public.deals set status = 'cancelled' where id = did;
    update public.offers set status = 'withdrawn' where id = d.offer_id;
    perform public._deal_log(did, 'admin', 'cancel', note);
    perform public.push_notice(d.buyer_id, 'deal', 'The deal was cancelled', d.title, d.listing_id);
    perform public.push_notice(d.seller_id, 'deal', 'The deal was cancelled', d.title, d.listing_id);

  elsif act = 'reopen' then
    if d.status <> 'disputed' then raise exception 'The deal has no open problem.'; end if;
    update public.deals set status = case when d.handed_at is not null then 'handed_over' else 'in_escrow' end where id = did;
    perform public._deal_log(did, 'admin', 'reopen', note);

  elsif act = 'note' then
    update public.deals set admin_note = left(note, 500) where id = did;
    perform public._deal_log(did, 'admin', 'note', note);
  else
    raise exception 'Unknown action.';
  end if;
end; $$;

-- 7. Rules: who can call what, and sales only through the deal room
revoke execute on function public._deal_log(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public._make_deal(uuid) from public, anon, authenticated;
revoke execute on function public.open_deal(uuid) from public, anon;
revoke execute on function public.deal_pay(uuid, text) from public, anon;
revoke execute on function public.deal_payout_info(uuid, text) from public, anon;
revoke execute on function public.deal_handover(uuid, text, text) from public, anon;
revoke execute on function public.deal_accept(uuid) from public, anon;
revoke execute on function public.deal_dispute(uuid, text) from public, anon;
revoke execute on function public.deal_cancel(uuid) from public, anon;
revoke execute on function public.admin_deal(uuid, text, text, text) from public, anon;
grant execute on function public.open_deal(uuid) to authenticated;
grant execute on function public.deal_pay(uuid, text) to authenticated;
grant execute on function public.deal_payout_info(uuid, text) to authenticated;
grant execute on function public.deal_handover(uuid, text, text) to authenticated;
grant execute on function public.deal_accept(uuid) to authenticated;
grant execute on function public.deal_dispute(uuid, text) to authenticated;
grant execute on function public.deal_cancel(uuid) to authenticated;
grant execute on function public.admin_deal(uuid, text, text, text) to authenticated;
revoke execute on function public.mark_sold(uuid) from authenticated;
