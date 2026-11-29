/**
 * Speak Up Cloud Functions.
 *
 * onHelpAlert: when a speaker presses Help (users/{uid}/alerts/{id}, created only by the speaker with {kind, at}),
 * push a notification to every device of every caregiver in their circle, so the alert reaches a caregiver whose
 * console is closed. Dead tokens are removed. No conversation content exists server-side to send.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, type Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { logger } from 'firebase-functions';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { buildHelpPush, isDeadToken, shouldPush, type DeviceToken } from './helpAlert';

initializeApp();
const db = getFirestore();

export const onHelpAlert = onDocumentCreated({ document: 'users/{uid}/alerts/{alertId}', region: 'us-central1', retry: false }, async (event) => {
  const uid = event.params.uid;
  const alert = event.data?.data();
  if (!alert || alert.kind !== 'help') return;
  const atMs = (alert.at as Timestamp | undefined)?.toMillis?.() ?? Date.now();

  // Cooldown: one push per burst of presses.
  const recent = await db.collection(`users/${uid}/alerts`).orderBy('at', 'desc').limit(3).get();
  const previous = recent.docs.find((d) => d.id !== event.params.alertId);
  const prevMs = (previous?.get('at') as Timestamp | undefined)?.toMillis?.() ?? null;
  if (!shouldPush(atMs, prevMs)) {
    logger.info('help push skipped (cooldown)', { uid });
    return;
  }

  const [user, members] = await Promise.all([db.doc(`users/${uid}`).get(), db.collection(`users/${uid}/members`).get()]);
  const devices: DeviceToken[] = [];
  await Promise.all(members.docs.map(async (m) => {
    const snap = await db.collection(`caregivers/${m.id}/devices`).get();
    snap.docs.forEach((d) => devices.push({ cgUid: m.id, tokenId: d.id, token: String(d.get('token') ?? '') }));
  }));

  const push = buildHelpPush(uid, String(user.get('displayName') ?? ''), atMs, devices);
  if (!push) {
    logger.info('help alert: no caregiver devices registered', { uid, members: members.size });
    return;
  }

  const res = await getMessaging().sendEachForMulticast({
    tokens: push.tokens,
    data: push.data,
    webpush: { headers: { Urgency: 'high', TTL: '600' } },
  });
  const dead = new Set(res.responses.flatMap((r, i) => (!r.success && isDeadToken(r.error?.code) ? [push.tokens[i]] : [])));
  await Promise.all(devices.filter((d) => dead.has(d.token)).map((d) => db.doc(`caregivers/${d.cgUid}/devices/${d.tokenId}`).delete()));
  logger.info('help push sent', { uid, sent: res.successCount, failed: res.failureCount, removed: dead.size });
});
