/* FRIEND RIDE Food Delivery live checkout — additive; does not alter ride/OTP/push flows. */
(function(){
'use strict';
let restaurant=null,menu=[],categories=[],cart=[],lastOrder=null,activeCategory='All';
const ratePerKm=12;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Number(n||0).toFixed(2);
function message(s){const el=$('frFoodCheckoutStatus');if(el)el.textContent=s;}
function totals(){const subtotal=cart.reduce((n,x)=>n+x.price*x.qty,0),km=Number($('frFoodDistanceKm')?.value||0),fee=km>0?Math.round(km*ratePerKm*100)/100:0;return{subtotal,km,fee,total:Math.round((subtotal+fee)*100)/100};}
function renderCart(){
 const host=$('frFoodCartItems');if(!host)return;
 host.innerHTML=cart.length?cart.map(x=>'<div class="fr-cart-line"><div><b>'+esc(x.name)+'</b><small>'+money(x.price)+' each</small><div class="fr-qty-control"><button type="button" data-food-qty="'+esc(x.id)+'" data-delta="-1">−</button><b>'+x.qty+'</b><button type="button" data-food-qty="'+esc(x.id)+'" data-delta="1">＋</button></div></div><strong>'+money(x.price*x.qty)+'</strong></div>').join(''):'<div class="market-empty">Your food cart is empty. Add items from a restaurant menu.</div>';
 const t=totals(),summary=$('frFoodCartSummary');if(summary)summary.textContent='Food subtotal: '+money(t.subtotal)+' · Courier charge ('+money(ratePerKm)+'/km × '+(t.km||0)+' km): '+money(t.fee)+' · Total payable: '+money(t.total);
 const btn=$('frFoodPlaceOrderBtn');if(btn)btn.disabled=!cart.length||!restaurant||t.km<=0||t.km>100;
}
function addItem(id){const x=menu.find(v=>v.id===id);if(!x)return;const old=cart.find(v=>v.id===id);if(old)old.qty=Math.min(99,old.qty+1);else cart.push({id:x.id,name:x.item_name,price:Number(x.price),qty:1});renderCart();}
function renderCategories(){
 const names=['All',...new Set(menu.map(x=>(categories.find(c=>c.id===x.category_id)||{}).name||'Other'))];
 const host=$('restaurantMenuCategories');if(!host)return;
 host.innerHTML=names.map(n=>'<button class="'+(activeCategory===n?'active':'')+'" data-food-category="'+esc(n)+'">'+esc(n)+'</button>').join('');
}
function renderMenu(){
 const q=($('restaurantMenuSearch')?.value||'').toLowerCase(),host=$('restaurantMenuGrid');if(!host)return;
 const rows=menu.filter(x=>{const cat=(categories.find(c=>c.id===x.category_id)||{}).name||'Other';return(activeCategory==='All'||cat===activeCategory)&&(x.item_name||'').toLowerCase().includes(q);});
 host.innerHTML=rows.map(x=>'<article class="market-product"><div class="market-product-art">'+(x.is_veg?'🟢':'🔴')+'</div><div class="market-product-info"><b>'+esc(x.item_name)+'</b><small class="muted">'+esc((categories.find(c=>c.id===x.category_id)||{}).name||'Other')+' · '+(x.is_veg?'Veg':'Non-Veg')+'</small><div class="market-price">'+money(x.price)+'</div><small>'+esc(x.description||'')+'</small></div><button class="btn purple" type="button" data-food-add="'+esc(x.id)+'">＋ Add</button></article>').join('')||'<div class="market-empty">No available menu items found.</div>';
}
async function loadMenu(id){
 const host=$('restaurantMenuGrid');if(host)host.innerHTML='<div class="notice">Loading live restaurant menu…</div>';
 try{
  const r=await window.supabaseClientForFood.from('fr_restaurants').select('id,owner_id,restaurant_name,address,city,phone,upi_id,qr_code_path,approval_status,accepting_orders').eq('id',id).eq('approval_status','approved').eq('accepting_orders',true).maybeSingle();
  if(r.error)throw r.error;if(!r.data)throw Error('Restaurant is not accepting orders.');
  restaurant=r.data;
  const [a,b]=await Promise.all([
   window.supabaseClientForFood.from('fr_food_items').select('id,item_name,description,price,is_veg,is_available,image_path,category_id').eq('restaurant_id',id).eq('is_available',true).order('item_name'),
   window.supabaseClientForFood.from('fr_food_categories').select('id,name').eq('is_active',true).order('sort_order')
  ]);
  if(a.error)throw a.error;if(b.error)throw b.error;menu=a.data||[];categories=b.data||[];activeCategory='All';
  $('restaurantCatalogueTitle').textContent=restaurant.restaurant_name||'Restaurant Menu';
  renderCategories();renderMenu();window.showPage('restaurantCatalogue');
 }catch(e){if(host)host.innerHTML='<div class="notice">Menu unavailable: '+esc(e.message||e)+'</div>';}
}
async function loadRestaurants(){
 const host=$('restaurantVisualList'),status=$('frFoodStoreStatus');if(!host)return;
 host.innerHTML='<div class="notice">Loading approved restaurants…</div>';
 try{
  const q=await window.supabaseClientForFood.from('fr_restaurants').select('id,restaurant_name,address,city,approval_status,accepting_orders').eq('approval_status','approved').eq('accepting_orders',true).order('restaurant_name');
  if(q.error)throw q.error;
  window.frLiveApprovedFoodRestaurants=q.data||[];
  renderRestaurants();
  if(status)status.textContent=window.frLiveApprovedFoodRestaurants.length
   ? window.frLiveApprovedFoodRestaurants.length+' approved restaurant(s) accepting orders.'
   : '0 approved restaurants. Complete restaurant registration, Admin approval, and turn Accepting Orders on to appear here.';
 }catch(e){host.innerHTML='<div class="notice">Restaurant list unavailable: '+esc(e.message||e)+'</div>';}
}
function renderRestaurants(){
 const host=$('restaurantVisualList'),q=($('restaurantSearch')?.value||'').toLowerCase();if(!host)return;
 const rows=(window.frLiveApprovedFoodRestaurants||[]).filter(x=>(x.restaurant_name+' '+x.address+' '+x.city).toLowerCase().includes(q));
 host.innerHTML=rows.map(x=>'<button class="market-store" type="button" data-food-restaurant="'+esc(x.id)+'"><div class="market-store-art" style="--a:#fff0d7;--b:#ffc57b">🍽️</div><div class="market-store-info"><b>'+esc(x.restaurant_name)+'</b><small>Approved Restaurant</small><small>'+esc([x.address,x.city].filter(Boolean).join(', '))+' · Open Menu →</small></div></button>').join('')||'<div class="market-empty">No restaurants are accepting orders yet. Restaurant owners must register, receive Admin approval, and switch Accepting Orders on.</div>';
}
async function placeOrder(){
 const btn=$('frFoodPlaceOrderBtn');
 try{
  if(!window.currentUser||window.currentProfile?.role!=='customer')throw Error('Please sign in with your Customer account.');
  if(!restaurant||!cart.length)throw Error('Choose a restaurant and add food items.');
  const address=($('frFoodDeliveryAddress')?.value||$('foodAddress')?.value||'').trim();
  const phone=($('frFoodCustomerPhone')?.value||window.currentProfile?.phone||'').trim();
  if(address.length<8)throw Error('Enter a complete delivery address.');
  if(!/^\+?[0-9]{10,15}$/.test(phone))throw Error('Enter a valid 10–15 digit customer mobile number.');
  const t=totals();if(t.km<=0||t.km>100)throw Error('Enter a delivery distance between 0.5 and 100 km.');
  const method=$('frFoodPaymentMethod').value;
  if(method==='upi'&&!restaurant.upi_id)throw Error('This restaurant has not saved a UPI ID yet. Choose COD or contact the restaurant.');
  if(method==='qr_code'&&!restaurant.qr_code_path)throw Error('This restaurant has not uploaded a QR code yet. Choose COD or UPI.');
  const change=method==='cod'&&$('frFoodCashChangeFor').value?Number($('frFoodCashChangeFor').value):null;
  if(change!==null&&(!Number.isFinite(change)||change<t.total))throw Error('Cash change amount must be at least the order total.');
  btn.disabled=true;btn.textContent='Placing order…';
  const q=await window.supabaseClientForFood.rpc('fr_customer_place_food_order_v1',{p_restaurant_id:restaurant.id,p_delivery_address:address,p_customer_phone:phone,p_delivery_fee:t.fee,p_payment_method:method,p_items:cart.map(x=>({food_item_id:x.id,quantity:x.qty})),p_cash_change_for:change});
  if(q.error)throw q.error;const result=Array.isArray(q.data)?q.data[0]:q.data;if(!result?.order_id)throw Error('Order reference missing from server response.');
  lastOrder={...result,restaurant,method};
  if(method==='cod'){cart=[];renderCart();message('Food order #'+result.order_number+' placed. Pay '+money(result.total_amount)+' in cash to the delivery partner when your food arrives.');window.showPage('orders');}
  else await showPaymentPanel();
 }catch(e){message('Food order failed: '+(e.message||e));}
 finally{if(btn){btn.disabled=false;btn.textContent='Place Food Order';}renderCart();}
}
async function showPaymentPanel(){
 const panel=$('frFoodPaymentPanel'),r=lastOrder.restaurant;let qr='',upi='';
 if(r.qr_code_path){const q=await window.supabaseClientForFood.storage.from('partner-qr').createSignedUrl(r.qr_code_path,300);if(!q.error&&q.data?.signedUrl)qr='<img src="'+esc(q.data.signedUrl)+'" alt="Restaurant payment QR" style="display:block;width:min(230px,100%);margin:10px auto;background:#fff;padding:8px;border-radius:12px">';}
 if(r.upi_id)upi='<p><b>Restaurant UPI ID:</b> '+esc(r.upi_id)+'</p><button class="btn light" type="button" id="frFoodCopyUpi">Copy UPI ID</button>';
 const link=r.upi_id?'upi://pay?pa='+encodeURIComponent(r.upi_id)+'&pn='+encodeURIComponent(r.restaurant_name)+'&am='+encodeURIComponent(Number(lastOrder.total_amount).toFixed(2))+'&cu=INR&tn='+encodeURIComponent('Food order '+lastOrder.order_number):'';
 panel.style.display='block';panel.innerHTML='<h3>Pay Restaurant Directly</h3><p>Order #'+esc(lastOrder.order_number)+' · Total '+money(lastOrder.total_amount)+'</p>'+qr+upi+(link?'<a class="btn purple" style="display:block;text-align:center;margin-top:10px;text-decoration:none" href="'+esc(link)+'">Open UPI App</a>':'')+'<div class="field"><label>UPI Transaction ID / UTR *</label><input id="frFoodPaymentReference" maxlength="120" placeholder="Enter UTR / transaction reference"></div><button class="btn purple" type="button" id="frFoodSubmitReference">Submit Payment Reference</button><div class="notice">Payment stays Pending until the restaurant verifies the transaction in its partner portal.</div>';
 $('frFoodSubmitReference').addEventListener('click',submitReference);
 if($('frFoodCopyUpi'))$('frFoodCopyUpi').addEventListener('click',()=>navigator.clipboard?.writeText(r.upi_id));
 message('Order placed. Complete the UPI/QR transfer, then submit your transaction reference.');
}
async function submitReference(){
 const ref=$('frFoodPaymentReference')?.value.trim();if(!lastOrder?.order_id||!ref){alert('Enter the UPI transaction reference.');return;}
 const q=await window.supabaseClientForFood.rpc('fr_customer_submit_food_payment_reference',{p_order_id:lastOrder.order_id,p_payment_reference:ref});
 if(q.error){alert('Reference not saved: '+q.error.message);return;}
 cart=[];renderCart();$('frFoodPaymentPanel').style.display='none';message('Payment reference submitted. Status: Pending restaurant verification.');window.showPage('orders');
}
window.frFoodGetCart=()=>({restaurant_id:restaurant?.id||null,restaurant_name:restaurant?.restaurant_name||'',partner_id:restaurant?.owner_id||null,items:cart.map(x=>({catalogue_item_id:x.id,item_name:x.name,quantity:x.qty,unit_price_paise:Math.round(Number(x.price||0)*100)}))});
function install(){
 const mainSb=window.supabaseClientForFood;
 if(!mainSb){
  const existing=window.sb;
  if(existing)window.supabaseClientForFood=existing;
 }
 if(!window.supabaseClientForFood)return;
 const cartSection='<section id="foodCart" class="page"><div class="card"><button class="btn light" style="width:auto" id="frFoodContinueShopping">← Continue Food Shopping</button><h2>🍽️ Food Cart & Checkout</h2><div id="frFoodCartItems"></div><div class="field"><label>Delivery Address *</label><textarea id="frFoodDeliveryAddress" placeholder="Enter complete delivery address"></textarea></div><div class="row"><div class="field"><label>Customer Mobile Number *</label><input id="frFoodCustomerPhone" type="tel" inputmode="numeric" maxlength="15" placeholder="10-digit mobile number"></div><div class="field"><label>Restaurant-to-you distance (km) *</label><input id="frFoodDistanceKm" type="number" min="0.5" max="100" step="0.1" placeholder="Enter distance"></div></div><div class="field"><label>Payment Method</label><select id="frFoodPaymentMethod"><option value="cod">Cash on Delivery (Food only)</option><option value="upi">UPI to Restaurant</option><option value="qr_code">Scan Restaurant QR</option></select></div><div class="field" id="frFoodCashChangeField"><label>Cash change required for (optional)</label><input id="frFoodCashChangeFor" type="number" min="0" step="0.01" placeholder="Example: 500"></div><div class="notice">Courier charge is shown separately at ₹12 per km. Enter the route distance shown by your map estimate. COD is available only for Food Delivery.</div><div id="frFoodCartSummary" class="notice"></div><button class="btn purple" id="frFoodPlaceOrderBtn" type="button">Place Food Order</button><div id="frFoodPaymentPanel" class="card" style="display:none;margin-top:14px"></div><div id="frFoodCheckoutStatus" class="notice" role="status" aria-live="polite">Your order and payment status will appear here.</div></div></section>';
 const foodSection=$('food'),shopSection=$('shops');
 if(foodSection&&shopSection&&!$('foodCart'))shopSection.insertAdjacentHTML('beforebegin',cartSection);
 const checkout=$('restaurantCatalogue')?.querySelector('button.btn.purple');
 if(checkout){checkout.textContent='🛒 View Food Cart & Checkout';checkout.onclick=()=>{window.showPage('foodCart');renderCart();};}
 if($('frFoodContinueShopping'))$('frFoodContinueShopping').onclick=()=>window.showPage('restaurantCatalogue');
 if($('frFoodDistanceKm'))$('frFoodDistanceKm').addEventListener('input',renderCart);
 if($('frFoodPaymentMethod'))$('frFoodPaymentMethod').addEventListener('change',()=>{$('frFoodCashChangeField').style.display=$('frFoodPaymentMethod').value==='cod'?'block':'none';});
 if($('frFoodPlaceOrderBtn'))$('frFoodPlaceOrderBtn').onclick=placeOrder;
 if($('restaurantVisualList'))$('restaurantVisualList').addEventListener('click',e=>{const b=e.target.closest('[data-food-restaurant]');if(b)loadMenu(b.dataset.foodRestaurant);});
 if($('restaurantMenuCategories'))$('restaurantMenuCategories').addEventListener('click',e=>{const b=e.target.closest('[data-food-category]');if(b){activeCategory=b.dataset.foodCategory;renderCategories();renderMenu();}});
 if($('restaurantMenuGrid'))$('restaurantMenuGrid').addEventListener('click',e=>{const b=e.target.closest('[data-food-add]');if(b)addItem(b.dataset.foodAdd);});
 if($('frFoodCartItems'))$('frFoodCartItems').addEventListener('click',e=>{const b=e.target.closest('[data-food-qty]');if(!b)return;const x=cart.find(v=>v.id===b.dataset.foodQty);if(!x)return;x.qty+=Number(b.dataset.delta);if(x.qty<1)cart=cart.filter(v=>v.id!==x.id);else x.qty=Math.min(99,x.qty);renderCart();});
 if($('restaurantSearch'))$('restaurantSearch').addEventListener('input',renderRestaurants);
 window.frLoadApprovedFoodStores=loadRestaurants;
 window.frRenderApprovedFoodStores=renderRestaurants;
 window.frOpenApprovedFoodStore=id=>loadMenu(id);
 window.renderRestaurantMenu=renderMenu;
 const originalShow=window.showPage;
 if(originalShow&&!window.__frFoodShowWrapped){window.showPage=function(page){const out=originalShow.apply(this,arguments);if(page==='food')loadRestaurants();return out;};window.__frFoodShowWrapped=true;}
 renderCart();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();