/* FRIEND RIDE Food Master admin CRUD. */
(function(){
'use strict';
const $=id=>document.getElementById(id),db=()=>window.supabaseClientForFood;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function admin(){return !!(window.currentUser&&window.currentUser.id&&String(window.selectedRole||'').toLowerCase()==='admin');}
function status(s){const x=$('frFoodMasterAdminStatus');if(x)x.textContent=s;}
async function load(){
 if(!admin())throw Error('Admin login required');
 const [c,a,i]=await Promise.all([
  db().from('food_categories').select('id,name,sort_order,is_active').order('sort_order'),
  db().from('food_addons').select('id,name,is_active,sort_order').order('sort_order'),
  db().from('food_items').select('id,name,category_id,is_veg,is_active,sort_order').order('sort_order').limit(500)
 ]);
 for(const x of [c,a,i])if(x.error)throw x.error;
 $('frFoodAdminCategorySelect').innerHTML=c.data.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');
 $('frFoodAdminItemSelect').innerHTML=i.data.map(x=>'<option value="'+x.id+'">'+esc(x.name)+' · '+(x.is_active?'Active':'Hidden')+'</option>').join('');
 $('frFoodAdminAddonSelect').innerHTML=a.data.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');
 $('frFoodAdminCounts').textContent=c.data.length+' categories · '+i.data.length+' items · '+a.data.length+' add-ons';
}
function install(){
 const host=$('adminDashboard');if(!host||$('frFoodMasterAdmin'))return;
 const card=document.createElement('section');card.className='card';card.id='frFoodMasterAdmin';card.style.marginTop='14px';
 card.innerHTML='<h3>🍱 Food Master Catalogue · Admin Manager</h3><p class="muted">Add, edit, hide and reorder master categories, food items and extras. Customer catalogue never contains prices.</p><div id="frFoodAdminCounts" class="notice">Load catalogue data to manage it.</div><div class="field"><label>New category</label><input id="frFoodAdminNewCategory" maxlength="80" placeholder="Category name"></div><button class="btn purple" id="frFoodAdminAddCategory">Add category</button><hr><div class="field"><label>Category for new item</label><select id="frFoodAdminCategorySelect"></select></div><div class="field"><label>Food item name</label><input id="frFoodAdminNewItem" maxlength="100" placeholder="Food item name"></div><div class="row" style="gap:12px"><label><input id="frFoodAdminVeg" type="checkbox" checked> Veg</label><label><input id="frFoodAdminSpice" type="checkbox"> Spice options apply</label></div><button class="btn purple" id="frFoodAdminAddItem">Add item</button><div class="field"><label>Existing item</label><select id="frFoodAdminItemSelect"></select></div><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn light" id="frFoodAdminToggleItem">Hide / restore item</button><button class="btn light" id="frFoodAdminMoveUp">Move up</button><button class="btn light" id="frFoodAdminMoveDown">Move down</button></div><hr><div class="field"><label>New add-on / extra</label><input id="frFoodAdminNewAddon" maxlength="80" placeholder="Extra chutney"></div><button class="btn purple" id="frFoodAdminAddAddon">Add add-on</button><div class="field"><label>Existing add-on</label><select id="frFoodAdminAddonSelect"></select></div><button class="btn light" id="frFoodAdminToggleAddon">Hide / restore add-on</button><div id="frFoodMasterAdminStatus" class="notice" role="status" style="margin-top:12px">Admin sign-in required.</div>';
 host.insertBefore(card,host.children[2]||null);
 $('frFoodAdminAddCategory').onclick=async()=>{try{if(!admin())throw Error('Admin login required');const name=$('frFoodAdminNewCategory').value.trim();if(!name)throw Error('Enter a category name');const {error}=await db().from('food_categories').insert({name,sort_order:999});if(error)throw error;$('frFoodAdminNewCategory').value='';await load();status('Category added.');}catch(e){status(e.message||String(e));}};
 $('frFoodAdminAddItem').onclick=async()=>{try{if(!admin())throw Error('Admin login required');const name=$('frFoodAdminNewItem').value.trim(),category_id=$('frFoodAdminCategorySelect').value;if(!name||!category_id)throw Error('Choose a category and enter an item name');const {error}=await db().from('food_items').insert({name,category_id,is_veg:$('frFoodAdminVeg').checked,spice_applicable:$('frFoodAdminSpice').checked,portion_options:[],allowed_addon_ids:[],sort_order:999,is_active:true});if(error)throw error;$('frFoodAdminNewItem').value='';await load();status('Food item added to the master catalogue.');}catch(e){status(e.message||String(e));}};
 $('frFoodAdminToggleItem').onclick=async()=>{try{if(!admin())throw Error('Admin login required');const id=$('frFoodAdminItemSelect').value;if(!id)throw Error('Choose an item');const {data,error}=await db().from('food_items').select('is_active').eq('id',id).single();if(error)throw error;const u=await db().from('food_items').update({is_active:!data.is_active}).eq('id',id);if(u.error)throw u.error;await load();status('Item visibility updated.');}catch(e){status(e.message||String(e));}};
 async function reorder(delta){try{if(!admin())throw Error('Admin login required');const id=$('frFoodAdminItemSelect').value;if(!id)throw Error('Choose an item');const {data,error}=await db().from('food_items').select('id,category_id,sort_order').eq('id',id).single();if(error)throw error;const {data:near,error:ne}=await db().from('food_items').select('id,sort_order').eq('category_id',data.category_id).order('sort_order',{ascending:delta<0}).limit(2);if(ne)throw ne;const other=near.find(x=>x.id!==id);if(!other)throw Error('No adjacent item in that direction');const a=await db().from('food_items').update({sort_order:other.sort_order}).eq('id',id);if(a.error)throw a.error;const b=await db().from('food_items').update({sort_order:data.sort_order}).eq('id',other.id);if(b.error)throw b.error;await load();$('frFoodAdminItemSelect').value=id;status('Item order updated.');}catch(e){status(e.message||String(e));}}
 $('frFoodAdminMoveUp').onclick=()=>reorder(-1);$('frFoodAdminMoveDown').onclick=()=>reorder(1);
 $('frFoodAdminAddAddon').onclick=async()=>{try{if(!admin())throw Error('Admin login required');const name=$('frFoodAdminNewAddon').value.trim();if(!name)throw Error('Enter an add-on name');const {error}=await db().from('food_addons').insert({name,applicable_categories:[],sort_order:999});if(error)throw error;$('frFoodAdminNewAddon').value='';await load();status('Add-on added.');}catch(e){status(e.message||String(e));}};
 $('frFoodAdminToggleAddon').onclick=async()=>{try{if(!admin())throw Error('Admin login required');const id=$('frFoodAdminAddonSelect').value;const {data,error}=await db().from('food_addons').select('is_active').eq('id',id).single();if(error)throw error;const u=await db().from('food_addons').update({is_active:!data.is_active}).eq('id',id);if(u.error)throw u.error;await load();status('Add-on visibility updated.');}catch(e){status(e.message||String(e));}};
 if(admin())load().catch(e=>status(e.message||String(e)));
}
document.addEventListener('DOMContentLoaded',install);if(document.readyState!=='loading')install();
window.frFoodMasterAdminRefresh=()=>load().catch(e=>status(e.message||String(e)));
})();
