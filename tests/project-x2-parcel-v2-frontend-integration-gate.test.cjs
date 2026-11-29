const fs=require('node:fs');
const assert=require('node:assert/strict');
// Parcel V2 frontend integration safety gate: do not switch RPC until QA migration/runtime matrix is approved and passed.
const html=fs.readFileSync('index.html','utf8');
assert.ok(html.includes("sb.rpc('fr_customer_create_parcel_request'"),'Current Parcel UI must retain the known legacy RPC until V2 QA approval');
assert.ok(!html.includes("sb.rpc('fr_customer_create_parcel_request_v2'"),'Parcel V2 frontend integration must not be enabled before QA runtime verification');
const gate=fs.readFileSync('docs/project-x2.1a-parcel-v2-runtime-test-matrix-2026-11-29.md','utf8');
for(const marker of ['migration approval and application','Concurrent same-key/same-payload calls','Customer A attempts lookup/retry of Customer B','Integration gate']) assert.ok(gate.includes(marker),'Parcel V2 runtime gate missing required coverage: '+marker);
console.log('YT Project X2 Parcel V2 frontend integration gate PASS (V2 remains safely unactivated)');
