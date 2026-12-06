-- Seed a distinct customer completion code automatically in the same transaction as each supported booking.
create or replace function public.fr_seed_service_completion_code()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_type text; v_id uuid;
begin
 if auth.uid() is null then return new; end if;
 v_id:=new.id;
 case tg_table_name
  when 'rides' then v_type:='RIDE';
  when 'fr_food_orders' then v_type:='FOOD';
  when 'fr_goods_orders' then v_type:='GOODS';
  when 'fr_cycle_delivery_orders' then v_type:='CYCLE';
  when 'fr_market_orders' then v_type:='GROCERY';
  when 'shop_orders' then v_type:='SHOP';
  when 'fr_service_bookings' then
   if lower(coalesce(to_jsonb(new)->>'service_type','')) like '%laundry%' or lower(coalesce(to_jsonb(new)->>'category','')) like '%laundry%' then v_type:='LAUNDRY'; else v_type:='SERVICE'; end if;
  when 'fr_phase13d_ers_rrs_bookings' then v_type:='ERS_RRS';
  when 'fr_station_bookings' then v_type:='STATION';
  else return new;
 end case;
 perform public.fr_customer_issue_service_completion_code(v_type,v_id);
 return new;
end;
$function$;

drop trigger if exists fr_seed_completion_code_ride on public.rides;
create trigger fr_seed_completion_code_ride after insert on public.rides for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_food on public.fr_food_orders;
create trigger fr_seed_completion_code_food after insert on public.fr_food_orders for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_goods on public.fr_goods_orders;
create trigger fr_seed_completion_code_goods after insert on public.fr_goods_orders for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_cycle on public.fr_cycle_delivery_orders;
create trigger fr_seed_completion_code_cycle after insert on public.fr_cycle_delivery_orders for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_grocery on public.fr_market_orders;
create trigger fr_seed_completion_code_grocery after insert on public.fr_market_orders for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_shop on public.shop_orders;
create trigger fr_seed_completion_code_shop after insert on public.shop_orders for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_service on public.fr_service_bookings;
create trigger fr_seed_completion_code_service after insert on public.fr_service_bookings for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_ers_rrs on public.fr_phase13d_ers_rrs_bookings;
create trigger fr_seed_completion_code_ers_rrs after insert on public.fr_phase13d_ers_rrs_bookings for each row execute function public.fr_seed_service_completion_code();
drop trigger if exists fr_seed_completion_code_station on public.fr_station_bookings;
create trigger fr_seed_completion_code_station after insert on public.fr_station_bookings for each row execute function public.fr_seed_service_completion_code();

revoke all on function public.fr_seed_service_completion_code() from public,anon,authenticated;
