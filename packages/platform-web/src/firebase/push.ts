/**
 * Web push for Help alerts (Firebase Cloud Messaging). A caregiver opts in on each device; the FCM token is stored
 * under caregivers/{uid}/devices (rules: only that caregiver can read or write it) and the onHelpAlert Cloud
 * Function sends to it. Uses the SDK's default VAPID key unless the project supplies its own.
 */
import type { FirebaseApp } from 'firebase/app';
import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { hashKey } from '@speakup/core';

export type PushResult = 'enabled' | 'denied' | 'unsupported' | 'failed';

export class PushRegistration {
  constructor(private readonly app: FirebaseApp, private readonly db: Firestore, private readonly vapidKey?: string) {}

  async supported(): Promise<boolean> {
    return typeof Notification === 'function' && 'serviceWorker' in navigator && (await isSupported().catch(() => false));
  }

  /** Must run from a user gesture (notification permission prompt). */
  async enable(caregiverUid: string): Promise<PushResult> {
    if (!(await this.supported())) return 'unsupported';
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'denied';
    try {
      const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/firebase-cloud-messaging-push-scope' });
      const token = await getToken(getMessaging(this.app), {
        serviceWorkerRegistration: reg,
        ...(this.vapidKey ? { vapidKey: this.vapidKey } : {}),
      });
      if (!token) return 'failed';
      await setDoc(doc(this.db, 'caregivers', caregiverUid, 'devices', hashKey([token])), {
        token, platform: 'web', createdAt: serverTimestamp(),
      });
      return 'enabled';
    } catch (e) {
      console.warn('[push] registration failed', e);
      return 'failed';
    }
  }
}
