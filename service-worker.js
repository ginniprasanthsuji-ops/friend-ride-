/* FRIEND RIDE PWA Service Worker — English role-aware push alerts */
self.addEventListener('install', (event) => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_) {
    data = { title: 'FRIEND RIDE', body: event.data ? event.data.text() : 'You have a new update.' };
  }

  const role = String(data.role || '').toLowerCase();
  const raw = String((data.title || '') + ' ' + (data.body || data.message || '')).toLowerCase();
  const isOrder = /order|store order|market order|ఆర్డర్|షాప్/.test(raw);
  const isRide = /ride|booking|trip|రైడ్|బుకింగ్/.test(raw);
  let title = data.title || 'FRIEND RIDE';
  let body = data.body || data.message || 'There is new information in FRIEND RIDE.';
  let vibration = [120, 70, 120];
  let requireInteraction = false;

  if (role === 'partner' && isOrder) {
    title = 'New order received';
    body = 'Your shop received a new order. Open the app to review it. ' + body;
    vibration = [250, 120, 250, 120, 450];
    requireInteraction = true;
  } else if (role === 'driver' && isRide) {
    title = 'New ride request';
    body = 'You received a new ride request. Open the app to review it. ' + body;
    vibration = [180, 100, 180, 100, 380];
    requireInteraction = true;
  } else if (role === 'customer' && (isOrder || isRide)) {
    title = isOrder ? 'Your order update' : 'Your ride update';
    vibration = [100, 60, 100];
  }

  const options = {
    body,
    icon: data.icon || './friendride-icon.svg',
    badge: data.badge || './friendride-icon.svg',
    tag: data.tag || ('fr-push-' + (data.ride_id || Date.now())),
    data: { url: data.url || './', ride_id: data.ride_id || null },
    vibrate: vibration,
    renotify: true,
    requireInteraction,
    silent: false
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
