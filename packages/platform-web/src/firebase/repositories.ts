/**
 * Firestore implementations of the core repository ports.
 * Document shapes here are the API contract enforced by firebase/firestore.rules: change both together.
 * No repository exists for utterances/transcripts: conversation content never reaches the server (ADR-2).
 */
import {
  collection, deleteDoc, doc, documentId, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch, type DocumentReference, type Firestore,
} from 'firebase/firestore';
import {
  LIMITS, METRICS_KEYS, SpeakUpError, coerceProfile, coerceSettings,
  type AccountDataRepository, type CareAlert, type CareSignalsRepository, type Invite, type Presence, type Member, type MembershipRepository, type MetricsDelta, type MetricsRepository, type Phrase,
  type PhraseRepository, type ProfileRepository, type Role, type Settings, type SettingsRepository, type StyleProfile,
  type Unsubscribe,
} from '@speakup/core';

const toDate = (v: unknown): Date | undefined => (v instanceof Timestamp ? v.toDate() : undefined);

function mapFirestoreError(e: unknown): SpeakUpError {
  if (e instanceof SpeakUpError) return e;
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return new SpeakUpError('PERMISSION_DENIED', 'You do not have access to this data', { cause: e });
  if (code === 'unavailable') return new SpeakUpError('OFFLINE', 'Offline; changes will sync when back online', { retryable: true, cause: e });
  return SpeakUpError.from(e);
}

// ------------------------------------------------------------------------------------------------
export class FirestoreSettingsRepository implements SettingsRepository {
  constructor(private readonly db: Firestore) {}

  async get(uid: string) {
    const snap = await getDoc(doc(this.db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { displayName: String(d.displayName ?? ''), settings: coerceSettings(d.settings) };
  }

  async save(uid: string, displayName: string, settings: Settings): Promise<void> {
    const ref = doc(this.db, 'users', uid);
    const body = { displayName: displayName.slice(0, LIMITS.displayName), settings: coerceSettings(settings) };
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) await updateDoc(ref, body);
      else await setDoc(ref, { schemaVersion: 1, createdAt: serverTimestamp(), ...body });
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }

  subscribe(uid: string, cb: (v: { displayName: string; settings: Settings } | null) => void): Unsubscribe {
    return onSnapshot(doc(this.db, 'users', uid), (snap) => {
      if (!snap.exists()) return cb(null);
      const d = snap.data();
      cb({ displayName: String(d.displayName ?? ''), settings: coerceSettings(d.settings) });
    }, () => cb(null));
  }
}

// ------------------------------------------------------------------------------------------------
export class FirestoreProfileRepository implements ProfileRepository {
  constructor(private readonly db: Firestore) {}

  private ref(uid: string) {
    return doc(this.db, 'users', uid, 'profile', 'current');
  }

  private map(d: Record<string, unknown>): StyleProfile {
    const version = typeof d.version === 'number' ? d.version : 0;
    return { ...coerceProfile(d, version), updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined, updatedAt: toDate(d.updatedAt) };
  }

  async get(uid: string): Promise<StyleProfile | null> {
    const snap = await getDoc(this.ref(uid));
    return snap.exists() ? this.map(snap.data()) : null;
  }

  /** Optimistic concurrency: transaction verifies version, rules verify version == prev + 1. */
  async save(uid: string, profile: Omit<StyleProfile, 'version'>, expectedVersion: number, actorUid: string): Promise<StyleProfile> {
    const ref = this.ref(uid);
    const clean = coerceProfile(profile, expectedVersion + 1);
    try {
      await runTransaction(this.db, async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists() ? Number(snap.data().version ?? 0) : 0;
        if (current !== expectedVersion) {
          throw new SpeakUpError('VERSION_CONFLICT', 'Someone else updated this profile; reload and try again', { retryable: true });
        }
        tx.set(ref, {
          version: clean.version, summary: clean.summary, people: clean.people, interests: clean.interests,
          signaturePhrases: clean.signaturePhrases, tone: clean.tone, updatedAt: serverTimestamp(), updatedBy: actorUid,
        });
      });
    } catch (e) {
      throw mapFirestoreError(e);
    }
    return { ...clean, updatedBy: actorUid };
  }

  subscribe(uid: string, cb: (p: StyleProfile | null) => void): Unsubscribe {
    return onSnapshot(this.ref(uid), (s) => cb(s.exists() ? this.map(s.data()) : null), () => cb(null));
  }

  async addIntake(uid: string, text: string, actorUid: string): Promise<void> {
    try {
      await setDoc(doc(collection(this.db, 'users', uid, 'intakes')), {
        text: text.slice(0, LIMITS.intake), createdAt: serverTimestamp(), createdBy: actorUid,
      });
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }
}

// ------------------------------------------------------------------------------------------------
export class FirestorePhraseRepository implements PhraseRepository {
  constructor(private readonly db: Firestore) {}

  private col(uid: string) {
    return collection(this.db, 'users', uid, 'phrases');
  }

  private q(uid: string) {
    return query(this.col(uid), orderBy('pinned', 'desc'), orderBy('updatedAt', 'desc'), limit(LIMITS.maxPhrases));
  }

  private map(id: string, d: Record<string, unknown>): Phrase {
    const source = d.source === 'topicPack' || d.source === 'learned' ? d.source : 'manual';
    return { id, text: String(d.text ?? ''), category: String(d.category ?? ''), pinned: d.pinned === true, source, updatedAt: toDate(d.updatedAt) };
  }

  async list(uid: string): Promise<Phrase[]> {
    const snap = await getDocs(this.q(uid));
    return snap.docs.map((s) => this.map(s.id, s.data()));
  }

  /** Idempotent upsert keyed by a client-generated id (retry-safe). createdAt is set only on create. */
  async upsert(uid: string, p: Phrase): Promise<void> {
    const body: Record<string, unknown> = {
      text: p.text.slice(0, LIMITS.phraseText), category: p.category.slice(0, LIMITS.phraseCategory),
      pinned: p.pinned, source: p.source, updatedAt: serverTimestamp(),
    };
    if (!p.updatedAt) body.createdAt = serverTimestamp(); // new phrases have never been read back
    try {
      await setDoc(doc(this.col(uid), p.id), body, { merge: true });
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }

  async remove(uid: string, id: string): Promise<void> {
    await deleteDoc(doc(this.col(uid), id)).catch((e) => { throw mapFirestoreError(e); });
  }

  subscribe(uid: string, cb: (phrases: Phrase[]) => void): Unsubscribe {
    return onSnapshot(this.q(uid), (snap) => cb(snap.docs.map((s) => this.map(s.id, s.data()))), () => cb([]));
  }

  async addTopicPack(uid: string, pack: { title: string; context: string; phrases: string[] }, actorUid: string): Promise<void> {
    await setDoc(doc(collection(this.db, 'users', uid, 'topicPacks')), {
      title: pack.title, context: pack.context, phrases: pack.phrases.slice(0, LIMITS.topicPackPhrases),
      createdAt: serverTimestamp(), createdBy: actorUid,
    }).catch((e) => { throw mapFirestoreError(e); });
  }
}

// ------------------------------------------------------------------------------------------------
export class FirestoreMembershipRepository implements MembershipRepository {
  constructor(private readonly db: Firestore) {}

  async createInvite(i: Invite): Promise<void> {
    await setDoc(doc(this.db, 'invites', i.code), {
      speakerUid: i.speakerUid, speakerDisplayName: i.speakerDisplayName, role: i.role,
      createdAt: serverTimestamp(), expiresAt: Timestamp.fromDate(i.expiresAt),
    }).catch((e) => { throw mapFirestoreError(e); });
  }

  async getInvite(code: string): Promise<Invite | null> {
    try {
      const snap = await getDoc(doc(this.db, 'invites', code));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        code, speakerUid: String(d.speakerUid), speakerDisplayName: String(d.speakerDisplayName ?? ''),
        role: (d.role === 'slp' ? 'slp' : 'caregiver') as Role, expiresAt: toDate(d.expiresAt) ?? new Date(0),
      };
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }

  /** One atomic batch; security rules verify the invite and require its deletion in the same batch. */
  async redeemInvite(i: Invite, memberUid: string, memberDisplayName: string): Promise<void> {
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'users', i.speakerUid, 'members', memberUid), {
      role: i.role, displayName: memberDisplayName, addedAt: serverTimestamp(), inviteCode: i.code,
    });
    batch.set(doc(this.db, 'caregivers', memberUid, 'speakers', i.speakerUid), {
      speakerDisplayName: i.speakerDisplayName, role: i.role, addedAt: serverTimestamp(),
    });
    batch.delete(doc(this.db, 'invites', i.code));
    try {
      await batch.commit();
    } catch (e) {
      const err = mapFirestoreError(e);
      throw err.code === 'PERMISSION_DENIED' ? new SpeakUpError('INVITE_INVALID', 'That code is invalid, expired or already used', { cause: e }) : err;
    }
  }

  async cancelInvite(code: string): Promise<void> {
    await deleteDoc(doc(this.db, 'invites', code)).catch((e) => { throw mapFirestoreError(e); });
  }

  async listMembers(speakerUid: string): Promise<Member[]> {
    const snap = await getDocs(collection(this.db, 'users', speakerUid, 'members'));
    return snap.docs.map((s) => ({
      uid: s.id, role: (s.data().role === 'slp' ? 'slp' : 'caregiver') as Role,
      displayName: String(s.data().displayName ?? ''), addedAt: toDate(s.data().addedAt),
    }));
  }

  async removeMember(speakerUid: string, memberUid: string): Promise<void> {
    const batch = writeBatch(this.db);
    batch.delete(doc(this.db, 'users', speakerUid, 'members', memberUid));
    batch.delete(doc(this.db, 'caregivers', memberUid, 'speakers', speakerUid));
    await batch.commit().catch((e) => { throw mapFirestoreError(e); });
  }

  async listSpeakers(caregiverUid: string) {
    const snap = await getDocs(collection(this.db, 'caregivers', caregiverUid, 'speakers'));
    return snap.docs.map((s) => ({
      speakerUid: s.id, speakerDisplayName: String(s.data().speakerDisplayName ?? ''),
      role: (s.data().role === 'slp' ? 'slp' : 'caregiver') as Role,
    }));
  }
}

// ------------------------------------------------------------------------------------------------
export class FirestoreMetricsRepository implements MetricsRepository {
  constructor(private readonly db: Firestore) {}

  /** Commutative server-side increments: safe under retries and concurrent devices. */
  async increment(uid: string, day: string, delta: MetricsDelta): Promise<void> {
    const body: Record<string, ReturnType<typeof increment>> = {};
    for (const k of METRICS_KEYS) {
      const v = delta[k];
      if (typeof v === 'number' && v > 0) body[k] = increment(Math.round(v));
    }
    if (!Object.keys(body).length) return;
    await setDoc(doc(this.db, 'users', uid, 'metrics', day), body, { merge: true }).catch((e) => { throw mapFirestoreError(e); });
  }

  async range(uid: string, fromDay: string, toDay: string) {
    const snap = await getDocs(query(
      collection(this.db, 'users', uid, 'metrics'),
      where(documentId(), '>=', fromDay), where(documentId(), '<=', toDay), orderBy(documentId()), limit(400),
    ));
    return snap.docs.map((s) => ({ day: s.id, ...(s.data() as MetricsDelta) }));
  }
}

// ------------------------------------------------------------------------------------------------
const SUBCOLLECTIONS = ['profile', 'intakes', 'phrases', 'topicPacks', 'members', 'metrics', 'alerts', 'presence'] as const;
const BATCH_LIMIT = 500; // Firestore max writes per batch

/** JSON-safe copy: Timestamps → ISO strings (portable export). */
function plain(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

/**
 * BE-22: export / erase everything the server holds about a speaker. Every read and delete is
 * authorized by firestore.rules (owner only; see "account erasure" rules tests).
 * Unredeemed invites can't be listed (no enumeration by design); they expire ≤ 24 h and hold only a display name.
 */
export class FirestoreAccountDataRepository implements AccountDataRepository {
  constructor(private readonly db: Firestore) {}

  async exportAll(uid: string): Promise<Record<string, unknown>> {
    try {
      const root = await getDoc(doc(this.db, 'users', uid));
      const out: Record<string, unknown> = { user: root.exists() ? plain(root.data()) : null };
      await Promise.all(SUBCOLLECTIONS.map(async (name) => {
        const snap = await getDocs(collection(this.db, 'users', uid, name));
        out[name] = snap.docs.map((d) => ({ id: d.id, ...(plain(d.data()) as Record<string, unknown>) }));
      }));
      return out;
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }

  async deleteAll(uid: string): Promise<{ deleted: number }> {
    try {
      const refs: DocumentReference[] = [];
      for (const name of SUBCOLLECTIONS) {
        const snap = await getDocs(collection(this.db, 'users', uid, name));
        for (const d of snap.docs) {
          refs.push(d.ref);
          // Revoke the caregiver's mirror so the speaker disappears from their console too.
          if (name === 'members') refs.push(doc(this.db, 'caregivers', d.id, 'speakers', uid));
        }
      }
      refs.push(doc(this.db, 'users', uid)); // root last: rules for children don't depend on it, but keep order stable
      for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
        const batch = writeBatch(this.db);
        for (const r of refs.slice(i, i + BATCH_LIMIT)) batch.delete(r);
        await batch.commit();
      }
      return { deleted: refs.length };
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }
}

// ------------------------------------------------------------------------------------------------
/**
 * Help alerts and "is answering" presence (users/{uid}/alerts, users/{uid}/presence/current).
 * Rules allow only {kind, at} and {composing, at} with server timestamps: no field can carry text.
 */
/** Help alerts are removed by a Firestore TTL policy on `expireAt` (see docs/OPERATIONS.md). */
const ALERT_TTL_MS = 30 * 86_400_000;

export class FirestoreCareSignalsRepository implements CareSignalsRepository {
  constructor(private readonly db: Firestore) {}

  async raiseAlert(speakerUid: string, kind: CareAlert['kind']): Promise<void> {
    try {
      await setDoc(doc(collection(this.db, 'users', speakerUid, 'alerts')), {
        kind, at: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + ALERT_TTL_MS),
      });
    } catch (e) {
      throw mapFirestoreError(e);
    }
  }

  subscribeAlerts(speakerUid: string, cb: (alerts: CareAlert[]) => void): Unsubscribe {
    const q = query(collection(this.db, 'users', speakerUid, 'alerts'), orderBy('at', 'desc'), limit(5));
    return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({
      id: d.id, kind: 'help' as const, at: toDate(d.data({ serverTimestamps: 'estimate' }).at)?.getTime() ?? Date.now(),
    }))), () => cb([]));
  }

  async setPresence(speakerUid: string, composing: boolean): Promise<void> {
    await setDoc(doc(this.db, 'users', speakerUid, 'presence', 'current'), { composing, at: serverTimestamp() }).catch(() => undefined);
  }

  subscribePresence(speakerUid: string, cb: (p: Presence | null) => void): Unsubscribe {
    return onSnapshot(doc(this.db, 'users', speakerUid, 'presence', 'current'), (snap) => {
      if (!snap.exists()) return cb(null);
      const d = snap.data({ serverTimestamps: 'estimate' });
      cb({ composing: d.composing === true, at: toDate(d.at)?.getTime() ?? Date.now() });
    }, () => cb(null));
  }
}
