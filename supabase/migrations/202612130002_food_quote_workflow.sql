-- Restaurant quotation inbox access and safe customer quote state transitions.
drop policy if exists quotation_items_restaurant_read on public.quotation_items;
create policy quotation_items_restaurant_read on public.quotation_items for select to authenticated
using(exists(select 1 from public.quotation_request q join public.fr_restaurants r on r.id=q.restaurant_id where q.id=quotation_id and r.owner_id=(select auth.uid())));
create or replace function public.fr_food_send_quote(
 p_quotation_id uuid,p_items jsonb,p_delivery_charge numeric default 0,p_packing_charge numeric default 0,p_valid_hours integer default 24,p_restaurant_note text default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_restaurant uuid;v_response uuid;v_total numeric(12,2):=0;v_line record;v_qty integer;v_addon_total numeric(12,2);v_seen integer:=0;v_expected integer;
begin
 if auth.uid() is null then raise exception 'Sign in required';end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'Quote items are required';end if;
 if coalesce(p_delivery_charge,0)<0 or coalesce(p_packing_charge,0)<0 then raise exception 'Charges cannot be negative';end if;
 if coalesce(p_valid_hours,0) not between 1 and 168 then raise exception 'Validity must be 1 to 168 hours';end if;
 select r.id into v_restaurant from public.fr_restaurants r join public.quotation_request q on q.restaurant_id=r.id where q.id=p_quotation_id and r.owner_id=auth.uid() and r.approval_status='approved';
 if v_restaurant is null then raise exception 'Quotation is not assigned to your approved restaurant';end if;
 if exists(select 1 from public.quotation_request q where q.id=p_quotation_id and q.status<>'requested') then raise exception 'This request is no longer awaiting a quote';end if;
 select count(*) into v_expected from public.quotation_items where quotation_id=p_quotation_id;
 if v_expected=0 then raise exception 'Quotation has no items';end if;
 insert into public.quotation_response(quotation_id,restaurant_id,delivery_charge,packing_charge,total,valid_until,status,restaurant_note)
 values(p_quotation_id,v_restaurant,p_delivery_charge,p_packing_charge,0,now()+(p_valid_hours||' hours')::interval,'quoted',p_restaurant_note)
 on conflict(quotation_id) do update set restaurant_id=excluded.restaurant_id,delivery_charge=excluded.delivery_charge,packing_charge=excluded.packing_charge,total=0,valid_until=excluded.valid_until,status='quoted',restaurant_note=excluded.restaurant_note,updated_at=now() returning id into v_response;
 delete from public.quotation_response_items where response_id=v_response;
 for v_line in select x.quotation_item_id,x.item_price,x.addon_prices,x.is_available from jsonb_to_recordset(p_items) as x(quotation_item_id uuid,item_price numeric,addon_prices jsonb,is_available boolean)
 loop
  if not exists(select 1 from public.quotation_items qi where qi.id=v_line.quotation_item_id and qi.quotation_id=p_quotation_id) then raise exception 'A quote line does not belong to this request';end if;
  if v_line.item_price is null or v_line.item_price<0 then raise exception 'Item price must be zero or greater';end if;
  if coalesce(v_line.addon_prices,'{}'::jsonb)<>'{}'::jsonb and jsonb_typeof(v_line.addon_prices)<>'object' then raise exception 'Add-on prices must be an object';end if;
  if exists(select 1 from jsonb_each_text(coalesce(v_line.addon_prices,'{}'::jsonb)) a where a.value::numeric<0) then raise exception 'Add-on price cannot be negative';end if;
  select qty into v_qty from public.quotation_items where id=v_line.quotation_item_id;
  select coalesce(sum(value::numeric),0) into v_addon_total from jsonb_each_text(coalesce(v_line.addon_prices,'{}'::jsonb));
  insert into public.quotation_response_items(response_id,quotation_item_id,item_price,addon_prices,is_available,line_total) values(v_response,v_line.quotation_item_id,v_line.item_price,coalesce(v_line.addon_prices,'{}'::jsonb),coalesce(v_line.is_available,true),case when coalesce(v_line.is_available,true) then round((v_line.item_price+v_addon_total)*v_qty,2) else 0 end);
  if coalesce(v_line.is_available,true) then v_total:=v_total+round((v_line.item_price+v_addon_total)*v_qty,2);end if;
  v_seen:=v_seen+1;
 end loop;
 if v_seen<>v_expected then raise exception 'Please price or mark unavailable every requested item';end if;
 v_total:=v_total+coalesce(p_delivery_charge,0)+coalesce(p_packing_charge,0);
 update public.quotation_response set total=v_total,updated_at=now() where id=v_response;
 update public.quotation_request set status='quoted',updated_at=now(),expires_at=now()+(p_valid_hours||' hours')::interval where id=p_quotation_id;
 return v_response;
end;$$;
create or replace function public.fr_food_customer_quote_action(p_quotation_id uuid,p_action text,p_note text default null)
returns text language plpgsql security definer set search_path=''
as $$
declare v_response uuid;v_status text;
begin
 if auth.uid() is null then raise exception 'Sign in required';end if;
 if p_action not in ('accept','reject','modify') then raise exception 'Invalid quote action';end if;
 select qr.id,qr.status into v_response,v_status from public.quotation_request q join public.quotation_response qr on qr.quotation_id=q.id where q.id=p_quotation_id and q.customer_id=auth.uid() for update of q,qr;
 if v_response is null then raise exception 'Quotation not found';end if;
 if v_status<>'quoted' then raise exception 'This quote is no longer awaiting your response';end if;
 if exists(select 1 from public.quotation_response where id=v_response and valid_until<=now()) then
  update public.quotation_response set status='expired',updated_at=now() where id=v_response;
  update public.quotation_request set status='expired',updated_at=now() where id=p_quotation_id;
  raise exception 'This quotation has expired';
 end if;
 if p_action='accept' then update public.quotation_response set status='accepted',updated_at=now() where id=v_response;update public.quotation_request set status='accepted',updated_at=now() where id=p_quotation_id;
 elsif p_action='reject' then update public.quotation_response set status='rejected',updated_at=now() where id=v_response;update public.quotation_request set status='rejected',updated_at=now() where id=p_quotation_id;
 else update public.quotation_response set status='rejected',updated_at=now() where id=v_response;update public.quotation_request set status='requested',customer_note=left(coalesce(p_note,''),500),updated_at=now() where id=p_quotation_id;end if;
 return case when p_action='modify' then 'requested' when p_action='accept' then 'accepted' else 'rejected' end;
end;$$;
revoke all on function public.fr_food_send_quote(uuid,jsonb,numeric,numeric,integer,text) from public,anon;
revoke all on function public.fr_food_customer_quote_action(uuid,text,text) from public,anon;
grant execute on function public.fr_food_send_quote(uuid,jsonb,numeric,numeric,integer,text) to authenticated;
grant execute on function public.fr_food_customer_quote_action(uuid,text,text) to authenticated;