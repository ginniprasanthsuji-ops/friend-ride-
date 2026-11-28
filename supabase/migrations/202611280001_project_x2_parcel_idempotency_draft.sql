-- Project X2 Parcel idempotency draft (review-only; do not apply yet).
-- Add a server-enforced customer request key so retries after network ambiguity
-- return the original parcel rather than creating a duplicate.
begin;
alter table public.fr_parcel_requests add column if not exists request_key uuid;
alter table public.fr_parcel_requests add column if not exists request_payload_fingerprint text;
create unique index if not exists fr_parcel_requests_customer_request_key_uq
 on public.fr_parcel_requests(customer_id,request_key) where request_key is not null;

create or replace function public.fr_customer_create_parcel_request_v2(
 p_sender_name text,p_sender_phone text,p_pickup_address text,
 p_receiver_name text,p_receiver_phone text,p_delivery_address text,
 p_description text,p_weight_kg numeric,p_request_key uuid
) returns table(parcel_id uuid,tracking_id text,status text)
language plpgsql security definer set search_path='' as $$
declare
 v_customer uuid:=auth.uid(); v_existing uuid; v_tracking text; v_status text;
 v_fingerprint text; v_saved_fingerprint text;
begin
 if v_customer is null then raise exception 'Authentication required'; end if;
 if p_request_key is null then raise exception 'Request key required'; end if;
 v_fingerprint:=jsonb_build_object(
  'sender_name',trim(coalesce(p_sender_name,'')),'sender_phone',p_sender_phone,
  'pickup_address',trim(coalesce(p_pickup_address,'')),
  'receiver_name',trim(coalesce(p_receiver_name,'')),'receiver_phone',p_receiver_phone,
  'delivery_address',trim(coalesce(p_delivery_address,'')),
  'description',trim(coalesce(p_description,'')),'weight_kg',p_weight_kg
 )::text;
 perform pg_advisory_xact_lock(hashtextextended(v_customer::text||':'||p_request_key::text,0));
 select id,tracking_id,status,request_payload_fingerprint into v_existing,v_tracking,v_status,v_saved_fingerprint
 from public.fr_parcel_requests where customer_id=v_customer and request_key=p_request_key;
 if found then
  if v_saved_fingerprint is distinct from v_fingerprint then
   raise exception 'Request key already used with different parcel details';
  end if;
  return query select v_existing,v_tracking,v_status; return;
 end if;
 select x.parcel_id,x.tracking_id,x.status into v_existing,v_tracking,v_status
 from public.fr_customer_create_parcel_request(
  p_sender_name,p_sender_phone,p_pickup_address,p_receiver_name,p_receiver_phone,
  p_delivery_address,p_description,p_weight_kg
 ) x;
 update public.fr_parcel_requests set request_key=p_request_key,request_payload_fingerprint=v_fingerprint
 where id=v_existing and customer_id=v_customer;
 return query select v_existing,v_tracking,v_status;
end; $$;
revoke all on function public.fr_customer_create_parcel_request_v2(text,text,text,text,text,text,text,numeric,uuid) from public,anon;
grant execute on function public.fr_customer_create_parcel_request_v2(text,text,text,text,text,text,text,numeric,uuid) to authenticated;
commit;
