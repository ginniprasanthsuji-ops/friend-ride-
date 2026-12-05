-- Disable Medicine as a Cycle Delivery service while preserving existing order rows.
alter table public.fr_cycle_delivery_orders
  drop constraint if exists fr_cycle_delivery_orders_service_type_check;

alter table public.fr_cycle_delivery_orders
  add constraint fr_cycle_delivery_orders_service_type_check
  check (service_type in ('Grocery','Food','Parcel','Shopping','Documents','Others'));
