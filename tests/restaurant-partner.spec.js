import { test, expect } from '@playwright/test';

test('Restaurant Partner Portal asks users to sign in through the Main App', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({status:200,contentType:'application/javascript',body:`window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:null},error:null}),signOut:async()=>({error:null})}})};`})
  );
  await page.goto('/restaurant-partner.html');
  await expect(page.locator('#authPanel')).toBeVisible();
  await expect(page.locator('#approvalBadge')).toHaveText('Sign-in required');
  await expect(page.getByRole('link',{name:'Open Main App'})).toHaveAttribute('href','./index.html');
});

test('Approved restaurant owner sees orders and can manage menu availability', async ({ page }) => {
  const mock = `
  const user={id:'restaurant-owner-1',email:'owner@example.test'};
  const rows={
    fr_restaurants:[{id:'restaurant-1',owner_id:user.id,restaurant_name:'Test Kitchen',phone:'9000000001',address:'Main Road',city:'Tekkali',fssai_license_no:'FSSAI-123',approval_status:'approved',accepting_orders:true,created_at:'2026-12-09T08:00:00Z'}],
    fr_food_categories:[{id:'cat-1',name:'Noodles'}],
    fr_food_items:[{id:'item-1',item_name:'Veg Hakka Noodles',description:'Classic noodles',price:170,is_veg:true,is_available:true,image_path:null,category_id:'cat-1',created_at:'2026-12-09T08:00:00Z'}],
    fr_food_orders:[{id:'order-1',order_number:107936,subtotal:280,delivery_fee:50.76,total_amount:330.76,payment_method:'cod',payment_status:'pending',order_status:'placed',delivery_type:'friend_ride',special_instructions:'Less spicy',created_at:'2026-12-09T08:00:00Z'}],
    fr_food_order_items:[{order_id:'order-1',item_name:'Mixed Non Veg Noodles',quantity:1,unit_price:280,line_total:280}]
  };
  window.supabase={createClient:()=>({
    auth:{getUser:async()=>({data:{user},error:null}),signOut:async()=>({error:null})},
    from:(table)=>({
      select:()=>{let result=rows[table]||[];const q={eq:()=>q,order:()=>q,limit:()=>q,in:()=>q,then:(resolve)=>resolve({data:result,error:null})};return q;},
      insert:async()=>({error:null}),
      update:()=>({eq:async()=>({error:null})})
    })
  })};
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({status:200,contentType:'application/javascript',body:mock})
  );
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/restaurant-partner.html');
  await expect(page.locator('#restaurantTitle')).toHaveText('Test Kitchen');
  await expect(page.locator('#approvalBadge')).toHaveText('APPROVED');
  await expect(page.locator('#todayCount')).toHaveText('1');
  await expect(page.locator('#newCount')).toHaveText('1');
  await expect(page.locator('#menuCount')).toHaveText('1');
  await page.getByRole('button',{name:'Orders'}).click();
  await expect(page.locator('#ordersList')).toContainText('Order #107936');
  await expect(page.locator('#ordersList')).toContainText('Mixed Non Veg Noodles');
  await page.getByRole('button',{name:'Menu Management'}).click();
  await expect(page.locator('#menuList')).toContainText('Veg Hakka Noodles');
  await expect(page.locator('#menuList')).toContainText('₹170.00');
  expect(errors).toEqual([]);
});
