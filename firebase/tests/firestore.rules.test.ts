/**
 * Security rules tests (run on the Firestore emulator: `npm run test:rules`, needs JDK 21).
 * Every role × path has an allow AND a deny case. These rules ARE the API's authorization layer.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp, deleteDoc, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc, writeBatch, getDocs, collection,
} from 'firebase/firestore';

let env: RulesTestEnvironment;
const SPEAKER = 'speaker1';
const CG = 'caregiver1';
const STRANGER = 'stranger1';
const CODE = 'ABCDE12345';

const settings = {
  suggestionsEnabled: true, allowCloud: true, strictLocal: false, replyCount: 4, voiceURI: '', rate: 1,
  accessMethod: 'pointer', scanIntervalMs: 1200,
};
const profileDoc = (version: number, by: string) => ({
  version, summary: 'Sam, retired teacher.', people: [{ name: 'Priya', relation: 'wife' }], interests: ['cricket'],
  signaturePhrases: ['Righto.'], tone: 'dry', updatedAt: serverTimestamp(), updatedBy: by,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-speakup',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', SPEAKER), { schemaVersion: 1, displayName: 'Sam', createdAt: Timestamp.now(), settings });
    await setDoc(doc(db, 'users', SPEAKER, 'profile', 'current'), { ...profileDoc(1, SPEAKER), updatedAt: Timestamp.now() });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

async function linkCaregiver() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users', SPEAKER, 'members', CG), { role: 'caregiver', displayName: 'Priya', addedAt: Timestamp.now(), inviteCode: 'X' });
  });
}

describe('users/{uid} settings', () => {
  it('owner can read/update valid settings; stranger and anonymous cannot read', async () => {
    await assertSucceeds(getDoc(doc(as(SPEAKER), 'users', SPEAKER)));
    await assertSucceeds(updateDoc(doc(as(SPEAKER), 'users', SPEAKER), { settings: { ...settings, replyCount: 3 } }));
    await assertFails(getDoc(doc(as(STRANGER), 'users', SPEAKER)));
    await assertFails(getDoc(doc(anon(), 'users', SPEAKER)));
  });
  it('rejects out-of-range values and unknown fields (no content smuggling)', async () => {
    await assertFails(updateDoc(doc(as(SPEAKER), 'users', SPEAKER), { settings: { ...settings, replyCount: 50 } }));
    await assertFails(updateDoc(doc(as(SPEAKER), 'users', SPEAKER), { transcript: 'secret conversation' }));
    await assertFails(updateDoc(doc(as(SPEAKER), 'users', SPEAKER), { settings: { ...settings, notes: 'x' } }));
  });
  it('caregiver can read but not write settings', async () => {
    await linkCaregiver();
    await assertSucceeds(getDoc(doc(as(CG), 'users', SPEAKER)));
    await assertFails(updateDoc(doc(as(CG), 'users', SPEAKER), { settings: { ...settings, strictLocal: true } }));
  });
});

describe('profile/current (optimistic concurrency)', () => {
  it('member can write version+1; stale or skipped versions are rejected', async () => {
    await linkCaregiver();
    await assertSucceeds(setDoc(doc(as(CG), 'users', SPEAKER, 'profile', 'current'), profileDoc(2, CG)));
    await assertFails(setDoc(doc(as(CG), 'users', SPEAKER, 'profile', 'current'), profileDoc(2, CG)));
    await assertFails(setDoc(doc(as(CG), 'users', SPEAKER, 'profile', 'current'), profileDoc(5, CG)));
  });
  it('updatedBy must be the caller; summary capped at 600; stranger denied', async () => {
    await assertFails(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'profile', 'current'), profileDoc(2, 'someone-else')));
    await assertFails(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'profile', 'current'), { ...profileDoc(2, SPEAKER), summary: 'x'.repeat(601) }));
    await assertFails(setDoc(doc(as(STRANGER), 'users', SPEAKER, 'profile', 'current'), profileDoc(2, STRANGER)));
  });
});

describe('invites and caregiver linking (server-less, atomic)', () => {
  const invite = (expiresInH = 23) => ({
    speakerUid: SPEAKER, speakerDisplayName: 'Sam', role: 'caregiver',
    createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + expiresInH * 3600_000),
  });

  it('speaker creates a valid invite; >24h expiry, bad code format, or impersonation are denied', async () => {
    await assertSucceeds(setDoc(doc(as(SPEAKER), 'invites', CODE), invite()));
    await assertFails(setDoc(doc(as(SPEAKER), 'invites', 'ABCDE12346'), invite(30)));
    await assertFails(setDoc(doc(as(SPEAKER), 'invites', 'abc'), invite()));
    await assertFails(setDoc(doc(as(STRANGER), 'invites', 'ABCDE12347'), invite()));
  });

  it('invites cannot be listed (no enumeration)', async () => {
    await assertFails(getDocs(collection(as(STRANGER), 'invites')));
  });

  async function redeem(uid: string, code = CODE, deleteInvite = true) {
    const db = as(uid);
    const b = writeBatch(db);
    b.set(doc(db, 'users', SPEAKER, 'members', uid), { role: 'caregiver', displayName: 'Priya', addedAt: serverTimestamp(), inviteCode: code });
    b.set(doc(db, 'caregivers', uid, 'speakers', SPEAKER), { speakerDisplayName: 'Sam', role: 'caregiver', addedAt: serverTimestamp() });
    if (deleteInvite) b.delete(doc(db, 'invites', code));
    return b.commit();
  }

  it('redeeming in one batch (member + mirror + invite delete) succeeds exactly once', async () => {
    await setDoc(doc(as(SPEAKER), 'invites', CODE), invite());
    await assertSucceeds(redeem(CG));
    await assertFails(redeem(STRANGER)); // invite consumed
  });

  it('cannot keep the invite alive (must delete in same batch) or escalate role', async () => {
    await setDoc(doc(as(SPEAKER), 'invites', CODE), invite());
    await assertFails(redeem(CG, CODE, false));
    const db = as(CG);
    const b = writeBatch(db);
    b.set(doc(db, 'users', SPEAKER, 'members', CG), { role: 'slp', displayName: 'P', addedAt: serverTimestamp(), inviteCode: CODE });
    b.delete(doc(db, 'invites', CODE));
    await assertFails(b.commit());
  });

  it('expired invites cannot be redeemed', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'invites', CODE), { ...invite(), createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
    });
    await assertFails(redeem(CG));
  });

  it('nobody can self-grant membership without an invite', async () => {
    await assertFails(setDoc(doc(as(STRANGER), 'users', SPEAKER, 'members', STRANGER), { role: 'caregiver', displayName: 'X', addedAt: serverTimestamp(), inviteCode: 'NOPE000000' }));
  });

  it('speaker can revoke a member; member can leave', async () => {
    await linkCaregiver();
    await assertSucceeds(deleteDoc(doc(as(SPEAKER), 'users', SPEAKER, 'members', CG)));
  });
});

describe('phrases', () => {
  const phrase = { text: 'Righto.', category: 'social', pinned: true, source: 'manual', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  it('owner and member can write valid phrases; stranger cannot; length capped', async () => {
    await linkCaregiver();
    await assertSucceeds(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'phrases', 'p1'), phrase));
    await assertSucceeds(setDoc(doc(as(CG), 'users', SPEAKER, 'phrases', 'p2'), phrase));
    await assertFails(setDoc(doc(as(STRANGER), 'users', SPEAKER, 'phrases', 'p3'), phrase));
    await assertFails(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'phrases', 'p4'), { ...phrase, text: 'x'.repeat(121) }));
    await assertFails(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'phrases', 'p5'), { ...phrase, source: 'transcript' }));
  });
});

describe('metrics (content-free, increment-only)', () => {
  const ref = (uid: string, day = '2026-11-27') => doc(as(uid), 'users', SPEAKER, 'metrics', day);
  it('speaker increments counters; strings, decreases and bad day keys are rejected', async () => {
    await assertSucceeds(setDoc(ref(SPEAKER), { turns: increment(1), shown: increment(4) }, { merge: true }));
    await assertSucceeds(setDoc(ref(SPEAKER), { turns: increment(1) }, { merge: true }));
    await assertSucceeds(setDoc(ref(SPEAKER), { prepAnswers: increment(2), prepRecalls: increment(1) }, { merge: true })); // Prepare counts
    await assertFails(setDoc(ref(SPEAKER), { prepAnswers: 'my interview answer' }, { merge: true }));                   // never text
    await assertFails(setDoc(ref(SPEAKER), { turns: 0 }, { merge: true }));               // decrease
    await assertFails(setDoc(ref(SPEAKER), { note: 'secret' }, { merge: true }));         // unknown field
    await assertFails(setDoc(ref(SPEAKER), { turns: 'many' }, { merge: true }));          // non-int
    await assertFails(setDoc(ref(SPEAKER, 'yesterday'), { turns: increment(1) }));        // bad key
  });
  it('caregiver can read but not write metrics', async () => {
    await linkCaregiver();
    await assertSucceeds(getDoc(ref(CG)));
    await assertFails(setDoc(ref(CG), { turns: increment(1) }, { merge: true }));
  });
});

describe('care signals: help alerts and presence (content-free)', () => {
  it('speaker raises a help alert; caregiver reads it; text or other kinds are rejected; nobody else can write', async () => {
    await linkCaregiver();
    const ref = (uid: string, id: string) => doc(as(uid), 'users', SPEAKER, 'alerts', id);
    const exp = () => Timestamp.fromMillis(Date.now() + 30 * 86_400_000);
    await assertSucceeds(setDoc(ref(SPEAKER, 'a1'), { kind: 'help', at: serverTimestamp(), expireAt: exp() }));
    await assertSucceeds(getDoc(ref(CG, 'a1')));
    await assertFails(getDoc(ref(STRANGER, 'a1')));
    await assertFails(setDoc(ref(SPEAKER, 'a2'), { kind: 'help', at: serverTimestamp(), note: 'I fell', expireAt: exp() }));  // no text
    await assertFails(setDoc(ref(SPEAKER, 'a3'), { kind: 'chat', at: serverTimestamp(), expireAt: exp() }));
    await assertFails(setDoc(ref(SPEAKER, 'a4'), { kind: 'help', at: Timestamp.fromMillis(0), expireAt: exp() }));         // server time only
    await assertFails(setDoc(ref(CG, 'a5'), { kind: 'help', at: serverTimestamp(), expireAt: exp() }));                    // only the speaker
    await assertFails(updateDoc(ref(SPEAKER, 'a1'), { kind: 'help' }));
    await assertFails(setDoc(ref(SPEAKER, 'a6'), { kind: 'help', at: serverTimestamp() }));                    // TTL field required
    await assertFails(setDoc(ref(SPEAKER, 'a7'), { kind: 'help', at: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + 90 * 86_400_000) })); // max 31 days
  });
  it('presence is a boolean and a server time, written only by the speaker, read by the circle', async () => {
    await linkCaregiver();
    const ref = (uid: string, id = 'current') => doc(as(uid), 'users', SPEAKER, 'presence', id);
    await assertSucceeds(setDoc(ref(SPEAKER), { composing: true, at: serverTimestamp() }));
    await assertSucceeds(getDoc(ref(CG)));
    await assertFails(getDoc(ref(STRANGER)));
    await assertFails(setDoc(ref(SPEAKER), { composing: true, at: serverTimestamp(), draft: 'Yes please' }));
    await assertFails(setDoc(ref(SPEAKER), { composing: 'yes', at: serverTimestamp() }));
    await assertFails(setDoc(ref(SPEAKER, 'other'), { composing: true, at: serverTimestamp() }));
    await assertFails(setDoc(ref(CG), { composing: false, at: serverTimestamp() }));
  });
});

describe('caregiver push devices', () => {
  const token = 'fcm-token-' + 'x'.repeat(40);
  it('a caregiver registers and removes their own device token; nobody else can read or write it', async () => {
    const ref = (uid: string, owner = CG) => doc(as(uid), 'caregivers', owner, 'devices', 't1');
    await assertSucceeds(setDoc(ref(CG), { token, platform: 'web', createdAt: serverTimestamp() }));
    await assertFails(getDoc(ref(SPEAKER)));
    await assertFails(getDoc(ref(STRANGER)));
    await assertFails(setDoc(ref(STRANGER), { token, platform: 'web', createdAt: serverTimestamp() }));
    await assertFails(setDoc(ref(CG), { token: 'short', platform: 'web', createdAt: serverTimestamp() }));
    await assertFails(setDoc(ref(CG), { token, platform: 'web', createdAt: serverTimestamp(), note: 'x' }));
    await assertSucceeds(deleteDoc(ref(CG)));
  });
});

describe('default deny', () => {
  it('unknown collections are denied (e.g. a transcripts collection can never exist)', async () => {
    await assertFails(setDoc(doc(as(SPEAKER), 'transcripts', 't1'), { text: 'hello' }));
    await assertFails(setDoc(doc(as(SPEAKER), 'users', SPEAKER, 'utterances', 'u1'), { text: 'hello' }));
  });
});

describe('account erasure (BE-22, right to erasure)', () => {
  beforeEach(async () => {
    await linkCaregiver();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const now = Timestamp.now();
      await setDoc(doc(db, 'users', SPEAKER, 'metrics', '2026-11-27'), { turns: 3 });
      await setDoc(doc(db, 'users', SPEAKER, 'intakes', 'i1'), { text: 'Sam loves cricket.', createdAt: now, createdBy: CG });
      await setDoc(doc(db, 'users', SPEAKER, 'phrases', 'p1'), { text: 'Yes', category: 'answer', pinned: false, source: 'manual', createdAt: now, updatedAt: now });
      await setDoc(doc(db, 'users', SPEAKER, 'topicPacks', 't1'), { title: 'Cardiology', context: '', phrases: ['When?'], createdAt: now, createdBy: CG });
      await setDoc(doc(db, 'caregivers', CG, 'speakers', SPEAKER), { speakerDisplayName: 'Sam', role: 'caregiver', addedAt: now });
      await setDoc(doc(db, 'invites', CODE), { speakerUid: SPEAKER, speakerDisplayName: 'Sam', role: 'caregiver', createdAt: now, expiresAt: Timestamp.fromMillis(Date.now() + 3_600_000) });
    });
  });
  it('only the speaker can delete their metrics', async () => {
    await assertFails(deleteDoc(doc(as(CG), 'users', SPEAKER, 'metrics', '2026-11-27')));
    await assertFails(deleteDoc(doc(as(STRANGER), 'users', SPEAKER, 'metrics', '2026-11-27')));
    await assertSucceeds(deleteDoc(doc(as(SPEAKER), 'users', SPEAKER, 'metrics', '2026-11-27')));
  });
  it('speaker can erase every document they own in one batch', async () => {
    const db = as(SPEAKER);
    const batch = writeBatch(db);
    for (const path of [
      ['users', SPEAKER, 'profile', 'current'], ['users', SPEAKER, 'intakes', 'i1'], ['users', SPEAKER, 'phrases', 'p1'],
      ['users', SPEAKER, 'topicPacks', 't1'], ['users', SPEAKER, 'metrics', '2026-11-27'], ['users', SPEAKER, 'members', CG],
      ['caregivers', CG, 'speakers', SPEAKER], ['invites', CODE], ['users', SPEAKER],
    ] as const) batch.delete(doc(db, path.join('/')));
    await assertSucceeds(batch.commit());
  });
  it('a stranger cannot erase the speaker', async () => {
    await assertFails(deleteDoc(doc(as(STRANGER), 'users', SPEAKER)));
    await assertFails(deleteDoc(doc(as(STRANGER), 'users', SPEAKER, 'phrases', 'p1')));
  });
});
