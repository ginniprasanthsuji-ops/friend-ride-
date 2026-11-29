-- Project X2.1A Food/Shop: expire stale quotes before customer acceptance.
-- Draft-only correction. Depends on the reviewed order/quote schema and prior RPC drafts.
begin;
create or replace function public.fr_customer_accept_market_quote(p_order_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_customer uuid:=auth.uid(); v_status text; v_total bigint; v_expiry timestamptz;
begin
 if v_customer is null then raise exception 'Authentication required'; end if;
 select status,total_amount_paise,quote_expires_at
 into v_status,v_total,v_expiry
 from public.fr_market_orders
 where order_id=p_order_id and customer_id=v_customer for update;
 if not found then raise exception 'Order not found for this customer'; end if;
 if v_status<>'quoted' or v_total is null then raise exception 'No active partner quote'; end if;
 if v_expiry is null then raise exception 'Quote expiry missing'; end if;
 if v_expiry<=now() then raise exception 'Quote expired'; end if;
 update public.fr_market_orders set status='customer_quote_accepted',updated_at=now()
 where order_id=p_order_id and customer_id=v_customer;
 return true;
end; $$;
revoke all on function public.fr_customer_accept_market_quote(uuid) from public,anon;
grant execute on function public.fr_customer_accept_market_quote(uuid) to authenticated;
commit;
