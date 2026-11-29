const fs=require('node:fs');const assert=require('node:assert/strict');
const migration=fs.readFileSync('supabase/migrations/202611290002_project_x2_driver_approval_review_rpc_draft.sql','utf8');
const app=fs.readFileSync('index.html','utf8');
const ui=app.slice(app.indexOf('function reviewDriverApplication(id,decision){'),app.indexOf('async function loadPartnerApprovals(){'));
for(const x of ['admin_review_driver(p_driver_id uuid,p_decision text)','returns boolean','auth.uid() is null','public.admin_users a where a.user_id=auth.uid()','p_decision not in (\'approved\',\'rejected\')','driver_approval_status=p_decision','where id=p_driver_id and role=\'driver\'','Driver application not found','revoke all on function public.admin_review_driver(uuid,text) from public,anon','grant execute on function public.admin_review_driver(uuid,text) to authenticated'])
 assert.ok(migration.includes(x),'Driver-review draft migration guard missing: '+x);
for(const x of ['sb.rpc(\'admin_review_driver\',{p_driver_id:id,p_decision:decision})','data!==true','selectedRole!==\'admin\''])
 assert.ok(ui.includes(x),'Driver-review UI/RPC contract missing: '+x);
assert.ok(!migration.includes('to anon'),'Driver-review RPC must never grant anon execute');

// Hardened edge-case/security assertions for this draft RPC.
for(const x of [
 'language plpgsql security definer set search_path=\'\'',
 'if p_driver_id is null then raise exception \'Driver ID required\'; end if;',
 'if p_decision is null or p_decision not in (\'approved\',\'rejected\') then raise exception \'Invalid decision\'; end if;',
 'returning id into v_updated;',
 'if v_updated is null then raise exception \'Driver application not found\'; end if;',
 'return true;'
]) assert.ok(migration.includes(x),'Driver-review edge-case guard missing: '+x);
assert.ok(!/grant\s+execute\s+on\s+function\s+public\.admin_review_driver\([^)]*\)\s+to\s+anon/i.test(migration),'Driver-review RPC must not grant anon execute');

console.log('Project X2.1A driver approval/rejection RPC draft static security and edge-case contract PASS (migration not applied)');
