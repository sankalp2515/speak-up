/*
 * Speak Up push service worker (Help alerts for caregivers), scope /firebase-cloud-messaging-push-scope.
 * Receives FCM data messages sent by the onHelpAlert Cloud Function and shows a notification, even when the
 * caregiver console is closed. Payload is content-free: who asked for help and when.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let msg = {};
  try { msg = event.data ? event.data.json() : {}; } catch { msg = {}; }
  const data = msg.data || msg;
  if (data.kind !== 'help') return;
  event.waitUntil(self.registration.showNotification(data.title || 'Help requested', {
    body: data.body || 'Help was pressed just now.',
    tag: `help-${data.speakerUid || ''}`,
    renotify: true,
    requireInteraction: true,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data: { url: data.url || '/app/#/caregiver' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/app/#/caregiver', self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find((c) => c.url.includes('/app/'));
    if (open) { await open.focus(); open.navigate?.(url); return; }
    await self.clients.openWindow(url);
  })());
});
