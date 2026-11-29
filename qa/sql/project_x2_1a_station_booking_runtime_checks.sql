-- Project X2.1-A runtime checks for station booking/cancellation.
-- Uses two existing QA auth.users IDs; all mutations are rolled back.
-- Run ONLY against QA Supabase. Never production.
begin;
do $$
declare
 v_ride uuid; v_booking uuid; v_count integer; v_status text; v_failed boolean;
 v_passenger uuid := '5c547653-3aac-48c6-a874-b6d20dd47b2c';
 v_driver uuid := '5b17101e-8efb-41f8-8ded-3e3513a21e55';
begin
 -- Three seats booked and cancelled: all three seats must return.
 perform set_config('request.jwt.claim.sub',v_passenger::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_passenger,'role','authenticated')::text,true);
 insert into public.fr_station_rides(ride_kind,driver_id,driver_name,driver_phone,vehicle_number,from_label,to_label,fare,payment_method,status,passenger_capacity,passengers_booked,departure_at)
 values('ERS',v_driver,'QA Driver','9876543210','QA-TEST','QA From','QA To',10,'cash','live',5,0,now()+interval '2 hours') returning id into v_ride;
 v_booking:=public.fr_station_book_ride(v_ride,3);
 select passengers_booked,status into v_count,v_status from public.fr_station_rides where id=v_ride;
 if v_count<>3 or v_status<>'live' then raise exception 'FAIL 3-seat booking: %, %',v_count,v_status; end if;
 perform public.fr_station_cancel_booking(v_booking);
 select passengers_booked,status into v_count,v_status from public.fr_station_rides where id=v_ride;
 if v_count<>0 or v_status<>'live' then raise exception 'FAIL 3-seat cancellation: %, %',v_count,v_status; end if;
 delete from public.fr_station_ride_bookings where ride_id=v_ride; delete from public.fr_station_rides where id=v_ride;
 -- Full capacity ride must reopen when the complete booking is cancelled.
 insert into public.fr_station_rides(ride_kind,driver_id,driver_name,driver_phone,vehicle_number,from_label,to_label,fare,payment_method,status,passenger_capacity,passengers_booked,departure_at)
 values('ERS',v_driver,'QA Driver','9876543210','QA-TEST','QA From','QA To',10,'cash','live',3,0,now()+interval '2 hours') returning id into v_ride;
 v_booking:=public.fr_station_book_ride(v_ride,3);
 select passengers_booked,status into v_count,v_status from public.fr_station_rides where id=v_ride;
 if v_count<>3 or v_status<>'booked' then raise exception 'FAIL full capacity booking: %, %',v_count,v_status; end if;
 perform public.fr_station_cancel_booking(v_booking);
 select passengers_booked,status into v_count,v_status from public.fr_station_rides where id=v_ride;
 if v_count<>0 or v_status<>'live' then raise exception 'FAIL full ride reopening: %, %',v_count,v_status; end if;
 delete from public.fr_station_ride_bookings where ride_id=v_ride; delete from public.fr_station_rides where id=v_ride;
 -- Duplicate and over-capacity attempts must fail without changing seats.
 insert into public.fr_station_rides(ride_kind,driver_id,driver_name,driver_phone,vehicle_number,from_label,to_label,fare,payment_method,status,passenger_capacity,passengers_booked,departure_at)
 values('ERS',v_driver,'QA Driver','9876543210','QA-TEST','QA From','QA To',10,'cash','live',4,0,now()+interval '2 hours') returning id into v_ride;
 v_booking:=public.fr_station_book_ride(v_ride,2);
 v_failed:=false; begin perform public.fr_station_book_ride(v_ride,1); exception when others then v_failed:=true; end;
 if not v_failed then raise exception 'FAIL duplicate passenger booking allowed'; end if;
 v_failed:=false; begin perform public.fr_station_book_ride(v_ride,3); exception when others then v_failed:=true; end;
 if not v_failed then raise exception 'FAIL over-capacity booking allowed'; end if;
 select passengers_booked,status into v_count,v_status from public.fr_station_rides where id=v_ride;
 if v_count<>2 or v_status<>'live' then raise exception 'FAIL rejected booking changed seats: %, %',v_count,v_status; end if;
 -- Driver cannot book own ride.
 perform set_config('request.jwt.claim.sub',v_driver::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_driver,'role','authenticated')::text,true);
 v_failed:=false; begin perform public.fr_station_book_ride(v_ride,1); exception when others then v_failed:=true; end;
 if not v_failed then raise exception 'FAIL driver self-booking allowed'; end if;
 -- Return passenger identity and check cancellation can only happen once.
 perform set_config('request.jwt.claim.sub',v_passenger::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_passenger,'role','authenticated')::text,true);
 perform public.fr_station_cancel_booking(v_booking);
 v_failed:=false; begin perform public.fr_station_cancel_booking(v_booking); exception when others then v_failed:=true; end;
 if not v_failed then raise exception 'FAIL repeated cancellation allowed'; end if;
 delete from public.fr_station_ride_bookings where ride_id=v_ride; delete from public.fr_station_rides where id=v_ride;
 raise notice 'PASS: 3-seat restore, full ride reopen, duplicate rejection, over-capacity rejection, self-book rejection, double-cancel rejection';
end $$;
rollback;