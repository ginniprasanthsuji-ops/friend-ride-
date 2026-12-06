-- Allow the Grocery / Friend Mart delivery lifecycle on market orders.
-- Preserve all existing order states and add explicit courier progress states.
alter table public.fr_market_orders
  drop constraint if exists fr_market_orders_status_check;

alter table public.fr_market_orders
  add constraint fr_market_orders_status_check
  check (status = any (array[
    'quote_requested','quoted','counter_offered','payment_pending',
    'accepted','rejected','preparing','ready','picked_up',
    'out_for_delivery','on_the_way','delivered','completed','cancelled'
  ]::text[]));
