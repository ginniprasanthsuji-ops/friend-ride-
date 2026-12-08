import { test, expect } from '@playwright/test';
import * as acorn from 'acorn';

test('Unified app home loads without uncaught JS errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  await page.goto('/');
  await expect(page.locator('#home')).toBeVisible({ timeout: 15000 });
  expect(errors, 'uncaught JS errors').toEqual([]);
});

test('Home navigation controls that are visible can be activated', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#home')).toBeVisible();
  // Avoid matching hidden duplicate labels in role launcher/other pages.
  const nav = page.locator('.bottom-nav, .bottom, .nav-bottom').filter({ visible: true }).first();
  if (await nav.count()) {
    const controls = nav.locator('button:visible, [role="button"]:visible');
    const count = await controls.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const control = controls.nth(i);
      await control.click({ timeout: 5000 });
      await page.waitForTimeout(150);
      // Role-gated navigation may open the login modal; stop rather than clicking through it.
      if (await page.locator('#authModal.show').count()) break;
    }
  }
});

test('Cycle Delivery and TASKO service cards open their request forms', async ({ page }) => {
  await page.goto('/');
  const launchers = page.locator('#frFeatureLaunchCards');
  await expect(launchers).toBeVisible({ timeout: 15000 });

  const cycleCard = launchers.locator('button').filter({ hasText: 'Cycle Delivery' }).first();
  await expect(cycleCard).toBeVisible();
  await cycleCard.click();

  const cycleModal = page.locator('#ufr21WorkflowModal');
  await expect(cycleModal).toHaveClass(/open/);
  await expect(cycleModal.locator('#ufr21WorkflowContent')).toContainText('Choose Delivery Service');
  await expect(cycleModal.locator('#ufr21CycleForm')).toBeVisible();
  await expect(cycleModal.locator('[name="pickup"]')).toHaveCount(1);
  await expect(cycleModal.locator('[name="drop"]')).toHaveCount(1);
  await page.locator('#ufr21Close').click();
  await expect(cycleModal).not.toHaveClass(/open/);

  const taskoCard = launchers.locator('button').filter({ hasText: 'TASKO' }).first();
  await expect(taskoCard).toBeVisible();
  await taskoCard.click();
  const taskoModal = page.locator('#ufr21WorkflowModal');
  await expect(taskoModal).toHaveClass(/open/);
  await expect(taskoModal.locator('#ufr21WorkflowContent h2')).toContainText('TASKO');
  await expect(taskoModal.locator('#ufr21Form')).toBeVisible();
  await page.locator('#ufr21Close').click();
  await expect(taskoModal).not.toHaveClass(/open/);
});

test('Vidyalaya direct entry opens the school workspace and shows login prompt when signed out', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frUnifiedAdditions')).toBeVisible({ timeout: 15000 });
  const card = page.locator('#frUnifiedAdditions button').filter({ hasText: 'Vidyalaya' }).first();
  await expect(card).toBeVisible();
  await card.click();
  const overlay = page.locator('#frVSchoolOverlay');
  await expect(overlay).toHaveClass(/open/);
  await expect(overlay.locator('#frVSchoolContent')).toContainText('Login required');
  await expect(overlay.locator('#frVSchoolContent')).toContainText('Please log in to FRIEND RIDE');
  await expect(page.locator('#frMainPartnerRegModal')).not.toBeVisible();
});


test('inline scripts are syntactically valid with line diagnostics', async ({ page }) => {
 await page.goto('/');
 const scripts=await page.locator('script:not([src])').evaluateAll(nodes=>nodes.map((node,index)=>({index,id:node.id||'(no id)',text:node.textContent})));
 const invalid=[];
 for(const s of scripts){try{acorn.parse(s.text,{ecmaVersion:'latest',sourceType:'script',allowAwaitOutsideFunction:true});}catch(e){invalid.push({index:s.index,id:s.id,line:e.loc?.line,column:e.loc?.column,error:e.message});}}
 expect(invalid,'inline script syntax errors with source locations').toEqual([]);
});


test('Protected existing-feature baseline markers remain present', async ({ page }) => {
  await page.goto('/');
  const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  const html = await page.locator('body').innerHTML();
  const markers = {
    otp: /otp/i.test(source + html),
    serviceWorkerNotifications: /serviceWorker\.register|serviceWorker\.ready/i.test(source + html),
    notificationPermission: /Notification\.requestPermission/i.test(source + html),
    pushManagerSupport: /PushManager/i.test(source + html),
    marketCheckout: /marketCheckout\s*\(/i.test(source + html),
    rideWorkflow: /ride/i.test(source + html),
    foodWorkflow: /food/i.test(source + html),
    parcelWorkflow: /parcel/i.test(source + html),
    unifiedTasko: /ufr21OpenTask/i.test(source + html),
    unifiedCycle: /ufr21OpenCycle/i.test(source + html),
    unifiedSchool: /ufr21OpenSchool/i.test(source + html)
  };
  expect(markers).toEqual(Object.fromEntries(Object.keys(markers).map(k => [k, true])));
});


test('Vidyalaya launcher remains visible when authentication is required', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUnifiedAdditions button').filter({ hasText: 'Vidyalaya' }).first().click();
  const overlay = page.locator('#frVSchoolOverlay');
  await expect(overlay).toHaveClass(/open/);
  await expect(overlay.locator('#frVSchoolContent')).toContainText('Login required');
  await expect(overlay.locator('#frVSchoolContent button')).toContainText('Login');
});


test('Vidyalaya school workspace does not silently fail while signed out', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUnifiedAdditions button').filter({ hasText: 'Vidyalaya' }).first().click();
  const overlay = page.locator('#frVSchoolOverlay');
  await expect(overlay).toHaveClass(/open/);
  await expect(overlay.locator('h3')).toContainText('Login required');
  await expect(overlay.locator('button')).toContainText('Login');
});


test('Vidyalaya attendance and parent dashboard workflow hooks are present', async ({ page }) => {
  await page.goto('/');
  const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  expect(source).toContain('frVSchoolSaveAttendance');
  expect(source).toContain('frVSchoolLinkParent');
  expect(source).toContain('renderAttendance');
  expect(source).toContain('renderParent');
  expect(source).toContain('renderStudentAttendance');
  expect(source).toContain('myattendance');
  expect(source).toContain('fr_vschool_parent_links');
  expect(source).toContain('fr_vschool_attendance');
  expect(source).toContain('attendance');
  expect(source).toContain('Child Dashboard');
});

test('Book Ride page opens and booking controls are visible', async ({ page }) => {
  await page.goto('/');
  // Use the visible public Explore path; hidden dashboard tiles can duplicate labels.
  await page.locator('#home button.fr-home-service').filter({ hasText: 'All Services' }).first().click();
  const rideBooking = page.locator('#explore button.tile').filter({ hasText: 'Ride Booking' }).first();
  await expect(rideBooking).toBeVisible();
  await rideBooking.click();
  await expect(page.locator('#ride')).toBeVisible();
  await expect(page.locator('#pickup')).toBeVisible();
  await expect(page.locator('#drop')).toBeVisible();
  await expect(page.locator('#fare')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Find Drivers' })).toBeVisible();
  const appSource = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  const bookRideStart=appSource.indexOf('async function saveRideRequest');
  expect(bookRideStart,'Book Ride submission function exists').toBeGreaterThan(-1);
  const bookRideEnd=appSource.indexOf('function validateSchedule',bookRideStart);
  expect(bookRideEnd,'Book Ride function boundary exists').toBeGreaterThan(bookRideStart);
  const bookRideHandler=appSource.slice(bookRideStart,bookRideEnd);
  expect(bookRideHandler).toContain("currentProfile?.role!=='customer'");
  expect(bookRideHandler).toContain('Customer OTP login is required.');
  expect(bookRideHandler).toContain('Enter pickup, drop-off, and a valid fare.');
  expect(bookRideHandler).toContain("sb.from('rides').insert(row).select('id,status').single()");
  expect(bookRideHandler).toContain("status:'requested'");
  expect(bookRideHandler).toContain("frActiveRideId=data.id");
  expect(bookRideHandler).toContain("showPage('tracking')");
  expect(bookRideHandler).toContain("alert('Ride Booking Error: '+e.message)");
});

test('ERS/RRS Station tabs and views switch correctly', async ({ page }) => {
  await page.goto('/');
  await page.locator('.fr-home-service').filter({ hasText: 'ERS / RRS Station' }).click();
  await expect(page.locator('#rideStation')).toBeVisible();
  await page.locator('#frTabERS').click();
  await expect(page.locator('#frTabERS')).toHaveClass(/active/);
  await page.locator('#frTabRRS').click();
  await expect(page.locator('#frTabRRS')).toHaveClass(/active/);
  await page.locator('#frStationPostTab').click();
  await expect(page.locator('#frStationPostView')).toBeVisible();
  await page.locator('#frStationBookingsTab').click();
  await expect(page.locator('#frStationBookingsView')).toBeVisible();
  await page.locator('#frStationLiveTab').click();
  await expect(page.locator('#frStationLiveView')).toBeVisible();
});


test('Driver Accept handler prevents duplicate clicks and restores on error', async ({ page }) => {
  await page.goto('/');
  const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  const start = source.indexOf('accept.onclick=async()=>');
  expect(start, 'Driver Accept click handler source exists').toBeGreaterThan(-1);
  const end = source.indexOf('const counter=document.createElement', start);
  expect(end, 'Driver Accept handler has a bounded source region').toBeGreaterThan(start);
  const handler = source.slice(start, end);
  // Contract checks for the handler state machine: lock -> RPC -> success,
  // with error recovery, plus distinct post-accept refresh/tracking handling.
  expect(handler).toContain('if(accept.disabled)return');
  expect(handler).toContain("accept.disabled=true;accept.textContent='Accepting…'");
  expect(handler).toContain("sb.rpc('accept_ride',{p_ride_id:r.id})");
  expect(handler).toContain('if(a.error)throw a.error');
  expect(handler).toContain("accept.textContent='Accepted ✓'");
  expect(handler).toContain("accept.classList.add('accepted')");
  expect(handler).toContain('await loadDriverRideRequests()');
  expect(handler).toContain('await startDriverLiveTracking(r.id)');
  expect(handler).toContain('Ride accepted, but follow-up refresh/tracking failed');
  expect(handler).toContain('accept.disabled=false;accept.textContent=\'✓ Accept\'');
  expect(handler).toContain("alert('Ride Accept: '+e.message)");
});


test('RRS driver photo compression produces preview under 1 MB', async ({ page }) => {
  await page.goto('/');
  await page.locator('.fr-home-service').filter({ hasText: 'ERS / RRS Station' }).click();
  await page.locator('#frTabRRS').click();
  await page.locator('#frStationPostTab').click();
  const input = page.locator('#frRrsDriverPhoto');
  await expect(input).toBeVisible();
  // Create a browser-native test image; no external asset or real user photo.
  const imageData = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < 1200; y += 20) {
      for (let x = 0; x < 1200; x += 20) {
        ctx.fillStyle = ((x + y) % 40) ? '#123456' : '#abcdef';
        ctx.fillRect(x, y, 20, 20);
      }
    }
    return new Promise(resolve => canvas.toBlob(async blob => resolve(Array.from(new Uint8Array(await blob.arrayBuffer()))), 'image/jpeg', 0.95));
  });
  await input.setInputFiles({ name: 'rrs-test.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(imageData) });
  await expect(page.locator('#frRrsDriverPhotoPreview')).toContainText(/Compressed successfully|compression/i, { timeout: 15000 });
  await expect(page.locator('#frRrsDriverPhotoPreview')).toContainText(/1 MB maximum/);
  const compressed = await page.locator('#frRrsDriverPhotoPreview img').getAttribute('src');
  expect(compressed).toMatch(/^data:image\/jpeg;base64,/);
  const compressedBytes = Math.floor((compressed.length - compressed.indexOf(',') - 1) * 3 / 4);
  expect(compressedBytes).toBeLessThanOrEqual(1024 * 1024);
});


test('RRS post form blocks incomplete ride details before backend submission', async ({ page }) => {
  await page.goto('/');
  await page.locator('.fr-home-service').filter({ hasText: 'ERS / RRS Station' }).click();
  await expect(page.locator('#rideStation')).toBeVisible();
  await page.locator('#frTabRRS').click();
  await page.locator('#frStationPostTab').click();
  await expect(page.locator('#frStationRRSForm')).toBeVisible();
  await page.locator('#frStationRRSForm button[onclick="frStationPostRRS()"]').click();
  await expect(page.locator('#frRrsPostMsg')).toContainText(/Please complete\/fix:.*driver photo.*rider name.*10-digit mobile.*bike registration.*from location.*to location.*fare greater than.*future departure/i);
  await expect(page.locator('#frRrsPostMsg')).not.toContainText(/SUCCESS: RRS ride posted/i);
});


test('Customer completion code card is green, bold, and warns not to share before completion', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const target=document.querySelector('#home');
    window.frRenderServiceCompletionCode('583921','TEST DELIVERY',target);
  });
  const card=page.locator('#home > .fr-service-completion-code');
  await expect(card).toBeVisible();
  await expect(card.locator('strong')).toHaveText('583 921');
  await expect(card).toContainText('DO NOT SHARE THIS CODE BEFORE COMPLETION');
  await expect(card).toContainText('Take a screenshot and keep this code');
  const color=await card.locator('strong').evaluate(el=>getComputedStyle(el).color);
  expect(color).toBe('rgb(22, 128, 60)');
});

test('Main App issues server-generated completion codes for ride, grocery and cycle bookings', async ({ page }) => {
  await page.goto('/');
  const source=await page.locator('script:not([src])').evaluateAll(nodes=>nodes.map(n=>n.textContent).join('\\n'));
  expect(source).toContain("p_service_type:'RIDE'");
  expect(source).toContain("p_service_type:'GROCERY'");
  expect(source).toContain("p_service_type:'CYCLE'");
  expect(source).toContain('frRenderServiceCompletionCode');
});


test('Vidyalaya menu stays a separate user workspace and admin gets an embedded registration inbox', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => openDrawer());
  const menu = page.locator('[data-fr-vidyalaya-dashboard="1"]');
  await expect(menu).toBeVisible();
  await expect(menu).toContainText('Vidyalaya');
  await expect(menu).not.toContainText('Admin');
  await page.evaluate(() => showPage('adminDashboard'));
  const adminPanel = page.locator('#adminDashboard');
  await expect(adminPanel.locator('#frAdminVidyalayaInbox')).toBeVisible();
  await expect(adminPanel).not.toContainText('Open Vidyalaya Admin Inbox & Dashboard');
  await expect(adminPanel.locator('#frAdminVidyalayaInbox')).toContainText('Student, teacher and parent registrations');
  await expect(adminPanel.locator('[data-vschool-filter="student"]')).toBeVisible();
  await expect(adminPanel.locator('[data-vschool-filter="teacher"]')).toBeVisible();
  await expect(adminPanel.locator('[data-vschool-filter="parent"]')).toBeVisible();
  await expect(adminPanel.locator('[data-vschool-filter="enquiry"]')).toBeVisible();
});
