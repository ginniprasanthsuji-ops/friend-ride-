-- X2.1-A urgent station booking RPC signature repair; applied to FRIEND RIDE QA only.
begin;
drop function if exists public.fr_station_book_ride(integer, uuid);
create or replace function public.fr_station_book_ride(p_ride_id uuid,p_passengers integer default 1)
returns uuid language plpgsql security definer set search_path=public,auth
as $$
declare v_booking uuid; v_ride public.fr_station_rides%rowtype;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 if p_passengers is null or p_passengers not between 1 and 10 then raise exception 'Passenger count must be 1-10'; end if;
 select * into v_ride from public.fr_station_rides where id=p_ride_id and status='live' for update;
 if not found then raise exception 'Ride is not available'; end if;
 if v_ride.driver_id=auth.uid() then raise exception 'Cannot book own ride'; end if;
 if v_ride.passengers_booked+p_passengers > v_ride.passenger_capacity then raise exception 'Only % passenger seats remaining',v_ride.passenger_capacity-v_ride.passengers_booked; end if;
 if exists(select 1 from public.fr_station_ride_bookings where ride_id=p_ride_id and passenger_id=auth.uid() and status in ('requested','confirmed')) then raise exception 'You already booked this ride'; end if;
 insert into public.fr_station_ride_bookings(ride_id,passenger_id,status,payment_method,passenger_count) values(p_ride_id,auth.uid(),'confirmed','cash',p_passengers) returning id into v_booking;
 update public.fr_station_rides set passengers_booked=passengers_booked+p_passengers,status=case when passengers_booked+p_passengers>=passenger_capacity then 'booked' else 'live' end where id=p_ride_id;
 return v_booking;
end $$;
revoke all on function public.fr_station_book_ride(uuid,integer) from public,anon;
grant execute on function public.fr_station_book_ride(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
