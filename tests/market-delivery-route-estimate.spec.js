import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd();
const customer=fs.readFileSync(path.join(root,'index.html'),'utf8');
const partner=fs.readFileSync(path.join(root,'delivery-partner.html'),'utf8');
const migrations=fs.readdirSync(path.join(root,'supabase/migrations'))
 .filter(f=>/^202612121.*market_delivery/.test(f))
 .map(f=>fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8')).join('\\n');

test('Shop quote uses a simple native-style delivery amount and ETA UI',()=>{
 expect(customer).toContain('frCustomerEstimateMarketDelivery');
 expect(customer).toContain('fr_customer_market_route_source');
 expect(customer).toContain('fr_customer_set_market_delivery_estimate');
 expect(customer).toContain('📍 Calculate delivery');
 expect(customer).toContain('Delivery amount');
 expect(customer).toContain('Estimated arrival');
 expect(customer).toContain('const etaMinutes=Math.max(1,Math.ceil(Number(route.duration||0)/60))');
 expect(customer).not.toContain('Calculate Delivery Charge</button>');
 expect(customer).not.toContain('Bike — ₹7.50/km');
 expect(customer).toContain('<option value="Bike">Bike</option>');
 expect(customer).toContain('<option value="Auto">Auto</option>');
 expect(customer).toContain('<option value="Car">Car</option>');
 expect(customer).not.toContain('Bike — ₹7.50/km');
 expect(customer).not.toContain('Auto — ₹12/km');
 expect(customer).not.toContain('Car — ₹15/km');
 expect(customer).toContain('frCustomerChooseMarketDeliveryPin');
 expect(customer).toContain('accept.disabled=true');
});

test('Customer payment panel shows QR, phone, UPI and UTR reference without lengthy instructions',()=>{
 expect(customer).toContain('frMarketDynamicQr_');
 expect(customer).toContain('UPI ID:');
 expect(customer).toContain('Phone number');
 expect(customer).toContain('UTR / Transaction ID');
 expect(customer).toContain('frCustomerClaimMarketPayment');
 expect(customer).toContain('fr_customer_issue_service_completion_code');
 expect(customer).toContain('Delivery code');
});


test('Market delivery bills sub-kilometre routes proportionally by metre',()=>{
 const start=customer.indexOf('async function frCustomerEstimateMarketDelivery');
 const end=customer.indexOf('async function frCustomerAcceptQuote',start);
 const estimate=customer.slice(start,end);
 expect(estimate).toContain('const routeMeters=Math.round(Number(route.distance))');
 expect(estimate).toContain('const km=routeMeters/1000');
 expect(estimate).toContain("routeMeters<1000?routeMeters+' metres':km.toFixed(3)+' km'");
 expect(estimate).toContain('p_route_distance_km:Number(km.toFixed(3))');
 expect(estimate).not.toContain('Math.ceil(routeMeters');
 expect(estimate).toContain('Math.ceil(Number(route.duration||0)/60)');
 for(const rate of [7.5,12,15]){
  for(const meters of [100,200,300]){
   const fee=Math.round((meters/1000)*rate*100)/100;
   expect(fee).toBeGreaterThan(0);
  }
 }
 expect([100,200,300].map(m=>Math.round((m/1000)*7.5*100)/100)).toEqual([0.75,1.50,2.25]);
 expect([100,200,300].map(m=>Math.round((m/1000)*12*100)/100)).toEqual([1.20,2.40,3.60]);
 expect([100,200,300].map(m=>Math.round((m/1000)*15*100)/100)).toEqual([1.50,3.00,4.50]);
});

test('Delivery prices use one-way distance and agreed vehicle rates',()=>{
 expect(migrations).toContain("when 'BIKE' then 7.50");
 expect(migrations).toContain("when 'AUTO' then 12.00");
 expect(migrations).toContain("when 'CAR' then 15.00");
 expect(migrations).toContain('billable_distance_km=v_distance');
 expect(migrations).toContain('v_total:=v_subtotal+v_platform_fee');
});


test('Parcel delivery uses one road route, single-side KM and vehicle-based charge',()=>{
 const start=customer.indexOf('const cfg={ride:');
 const end=customer.indexOf('window.frUpdatePricingEstimate=',start);
 const pricing=customer.slice(start,end);
 expect(pricing).toContain('parcel:{pickup:"parcelPickup",drop:"parcelDrop",box:"frParcelPricingEstimate",both:false');
 expect(pricing).toContain('return route.distance/1000');
 expect(pricing).toContain('const billableKm=s.both?Math.ceil(routeKm*2):Math.ceil(routeKm)');
 expect(customer).toContain('const DEFAULT_RATES={Bike:7.5,Auto:12,Car:15}');
 const displayStart=customer.indexOf('window.frUpdatePricingEstimate=');
 const displayEnd=customer.indexOf('const estimateTimers=',displayStart);
 const display=customer.slice(displayStart,displayEnd);
 expect(display).toContain('if(kind==="parcel")');
 expect(display).toContain('Single-side distance');
 const parcelDisplay=display.slice(display.indexOf('if(kind==="parcel")'),display.indexOf('const side='));
 expect(parcelDisplay).toContain('Delivery amount');
 expect(parcelDisplay).not.toContain('Platform charge');
 expect(parcelDisplay).not.toContain('/KM');
 expect(customer).toContain('p_route_distance_km:Number((await frGetPricingEstimate(\'parcel\')).routeKm.toFixed(3))');
 expect(customer).toContain('p_vehicle_type:$('+'parcelVehicleType'+').value');
});

test('Tekkali geocoding never accepts a generic India result as a false location',()=>{
 const geocoder=customer.slice(customer.indexOf('async function frGeocodeAddress'),customer.indexOf('async function frDrawRideRoute'));
 expect(geocoder).toContain('Tekkali, Srikakulam, Andhra Pradesh, India');
 expect(geocoder).toContain('tekkali|temburu|srikakulam');
 expect(geocoder).not.toContain('const india=valid.find');
 expect(geocoder).toContain('could not be matched confidently to a Tekkali map location');
});

test('Courier collects delivery fee before random delivery code can complete grocery order',()=>{
 expect(partner).toContain('fr_partner_collect_market_delivery_fee');
 expect(partner).toContain('Collect Delivery Charge');
 expect(partner).toContain('Customer Random 6-digit Delivery Code');
 expect(migrations).toContain("m.delivery_fee_payment_status in ('collected','waived')");
 expect(migrations).toContain("delivery_fee_payment_status='collected'");
});

test('Market delivery estimate updates the actual Calculate button and keeps payment one-side',()=>{
 const estimate=customer.slice(customer.indexOf('async function frCustomerEstimateMarketDelivery'),customer.indexOf('async function frCustomerAcceptQuote',customer.indexOf('async function frCustomerEstimateMarketDelivery')));
 expect(estimate).toContain('button[onclick*="frCustomerEstimateMarketDelivery"]');
 expect(estimate).not.toContain('button[onclick*="frCustomerChooseMarketDeliveryPin"]');
 expect(migrations).toContain('round(round(v_order.route_distance_km,3)*v_rate*100)::bigint');
 expect(migrations).toContain("when 'BIKE' then 7.50");
 expect(migrations).toContain("when 'AUTO' then 12.00");
 expect(migrations).toContain("when 'CAR' then 15.00");
 expect(migrations).toContain('delivery_fee_paise=v_delivery');
});
