-- Keep quotation line item prices and add-on prices in separate order totals.
-- Payment/order creation remains gated by an accepted, unexpired quotation.
create or replace function public.fr_food_quote_proceed_to_payment(p_quotation_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare
 v_customer uuid:=auth.uid(); v_q record; v_resp record; v_order uuid; v_number bigint; v_phone text;
 v_subtotal numeric(12,2):=0; v_addons numeric(12,2):=0; v_delivery numeric(12,2):=0; v_total numeric(12,2);
 v_upi text; v_qr text; v_item record; v_line_name text;
begin
 if v_customer is null then raise exception 'Customer login required'; end if;
 select q.* into v_q from public.quotation_request q where q.id=p_quotation_id and q.customer_id=v_customer for update;
 if not found then raise exception 'Quotation not found'; end if;
 if v_q.status<>'accepted' then raise exception 'Accept the restaurant quotation before payment'; end if;
 if v_q.food_order_id is not null then
  select o.order_number,o.id,o.total_amount into v_number,v_order,v_total from public.fr_food_orders o where o.id=v_q.food_order_id;
  select r.upi_id,r.qr_code_path into v_upi,v_qr from public.fr_restaurants r where r.id=v_q.restaurant_id;
  return jsonb_build_object('order_id',v_order,'order_number',v_number,'total_amount',v_total,'upi_id',v_upi,'qr_code_path',v_qr,'payment_status','pending');
 end if;
 select * into v_resp from public.quotation_response where quotation_id=p_quotation_id and status='accepted' and valid_until>now() order by updated_at desc limit 1;
 if not found then raise exception 'Accepted quotation has expired or is unavailable'; end if;
 select r.upi_id,r.qr_code_path into v_upi,v_qr from public.fr_restaurants r where r.id=v_q.restaurant_id and r.approval_status='approved';
 if v_upi is null and v_qr is null then raise exception 'Restaurant has not configured UPI or QR payment'; end if;
 select p.phone into v_phone from public.profiles p where p.id=v_customer;
 if coalesce(length(trim(v_phone)),0)<10 then raise exception 'Add a valid mobile number to your profile before payment'; end if;
 select coalesce(sum(ri.item_price*qi.qty),0),
        coalesce(sum((select coalesce(sum(greatest(0,value::numeric)),0) from jsonb_each_text(coalesce(ri.addon_prices,'{}'::jsonb)))*qi.qty),0)
 into v_subtotal,v_addons
 from public.quotation_response_items ri join public.quotation_items qi on qi.id=ri.quotation_item_id
 where ri.response_id=v_resp.id and ri.is_available=true;
 v_delivery:=v_resp.delivery_charge+v_resp.packing_charge;
 v_total:=round(v_subtotal+v_addons+v_delivery,2);
 if v_total<>round(v_resp.total,2) then raise exception 'Quotation total validation failed'; end if;
 insert into public.fr_food_orders(customer_id,restaurant_id,delivery_address,customer_phone,subtotal,addons_total,delivery_fee,total_amount,payment_method,payment_status,order_status,delivery_type,special_instructions)
 values(v_customer,v_q.restaurant_id,v_q.delivery_address,v_phone,v_subtotal,v_addons,v_delivery,v_total,case when v_upi is not null then 'upi' else 'qr_code' end,'pending','placed','friend_ride','Created from accepted quotation '||p_quotation_id::text)
 returning id,order_number into v_order,v_number;
 for v_item in
  select qi.*,ri.item_price,ri.addon_prices from public.quotation_items qi
  join public.quotation_response_items ri on ri.quotation_item_id=qi.id
  where qi.quotation_id=p_quotation_id and ri.response_id=v_resp.id and ri.is_available=true
 loop
  v_line_name:=v_item.display_name||case when v_item.portion is not null then ' ('||v_item.portion||')' else '' end
   ||case when v_item.spice is not null then ' · '||v_item.spice else '' end
   ||case when jsonb_array_length(coalesce(v_item.addons,'[]'::jsonb))>0 then ' · Add-ons: '||(select string_agg(value,'; ') from jsonb_array_elements_text(v_item.addons)) else '' end
   ||case when coalesce(v_item.note,'')<>'' then ' · Note: '||v_item.note else '' end;
  insert into public.fr_food_order_items(order_id,food_item_id,item_name,unit_price,quantity,line_total)
  values(v_order,null,v_line_name,v_item.item_price,v_item.qty,round(v_item.item_price*v_item.qty,2));
 end loop;
 insert into public.fr_food_deliveries(order_id,partner_type,delivery_status) values(v_order,'friend_ride','waiting');
 update public.quotation_request set food_order_id=v_order,updated_at=now() where id=p_quotation_id;
 return jsonb_build_object('order_id',v_order,'order_number',v_number,'total_amount',v_total,'payment_method',case when v_upi is not null then 'upi' else 'qr_code' end,'upi_id',v_upi,'qr_code_path',v_qr,'payment_status','pending');
end $$;
revoke all on function public.fr_food_quote_proceed_to_payment(uuid) from public,anon;
grant execute on function public.fr_food_quote_proceed_to_payment(uuid) to authenticated;
