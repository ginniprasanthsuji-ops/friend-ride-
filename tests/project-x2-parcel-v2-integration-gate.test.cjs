const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const draft=fs.readFileSync('supabase/migrations/202611280001_project_x2_parcel_idempotency_draft.sql','utf8');
const handlerStart=html.indexOf('async function submitParcelRequest(){');
const handlerEnd=html.indexOf('function submitServiceRequest()',handlerStart);
if(handlerStart<0||handlerEnd<=handlerStart)throw new Error('Parcel request handler not found');
const handler=html.slice(handlerStart,handlerEnd);
// QA backend V2 is not yet deployed; prevent an incompatible frontend call until deployment/test approval.
if(handler.includes('fr_customer_create_parcel_request_v2'))throw new Error('Parcel frontend V2 call must not be enabled before QA migration is applied and authenticated tests pass');
if(!handler.includes("sb.rpc('fr_customer_create_parcel_request'"))throw new Error('Legacy Parcel RPC call missing while V2 deployment is gated');
for(const marker of ['request_key uuid','request_payload_fingerprint text','fr_customer_create_parcel_request_v2','pg_advisory_xact_lock','Request key already used with different parcel details','grant execute on function public.fr_customer_create_parcel_request_v2'])if(!draft.includes(marker))throw new Error('Parcel V2 draft security/idempotency contract marker missing: '+marker);
if(!draft.includes('where customer_id=v_customer and request_key=p_request_key'))throw new Error('Parcel V2 key lookup must remain customer scoped');
console.log('Project X2 Parcel V2 integration gate PASS (frontend held on legacy RPC pending QA migration approval)');
