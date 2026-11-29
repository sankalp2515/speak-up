/**
 * Local (demo-mode) implementations of the core repository ports, on the device's IndexedDB (LocalStore 'kv').
 * Same contracts as the Firestore adapters: version checks, single-use invites, increment-only metrics.
 * Used when no Firebase project is configured, so the whole product works on one device.
 */
import {
  SpeakUpError, coerceProfile, coerceSettings, METRICS_KEYS,
  type AccountDataRepository, type CareAlert, type CareSignalsRepository, type Invite, type Presence, type LocalStore, type Member, type MembershipRepository, type MetricsDelta,
  type MetricsRepository, type Phrase, type PhraseRepository, type ProfileRepository, type Role, type Settings,
  type SettingsRepository, type StyleProfile, type Unsubscribe,
} from '@speakup/core';

const KV = 'kv';
type Listener<T> = (v: T) => void;

class Topic<T> {
  private readonly ls = new Set<Listener<T>>();
  on(l: Listener<T>): Unsubscribe { this.ls.add(l); return () => this.ls.delete(l); }
  emit(v: T) { this.ls.forEach((l) => l(v)); }
}

const k = (uid: string, name: string) => `${uid}:${name}`;

export class LocalSettingsRepository implements SettingsRepository {
  private readonly topic = new Topic<{ displayName: string; settings: Settings } | null>();
  constructor(private readonly store: LocalStore) {}
  async get(uid: string) {
    const v = await this.store.get<{ displayName: string; settings: Settings }>(KV, k(uid, 'settings'));
    return v ? { displayName: v.displayName, settings: coerceSettings(v.settings) } : null;
  }
  async save(uid: string, displayName: string, settings: Settings) {
    const v = { displayName: displayName.slice(0, 60), settings: coerceSettings(settings) };
    await this.store.set(KV, k(uid, 'settings'), v);
    this.topic.emit(v);
  }
  subscribe(uid: string, cb: (v: { displayName: string; settings: Settings } | null) => void): Unsubscribe {
    void this.get(uid).then(cb);
    return this.topic.on(cb);
  }
}

export class LocalProfileRepository implements ProfileRepository {
  private readonly topic = new Topic<StyleProfile | null>();
  constructor(private readonly store: LocalStore) {}
  async get(uid: string) {
    const v = await this.store.get<StyleProfile>(KV, k(uid, 'profile'));
    return v ? { ...coerceProfile(v, v.version ?? 1), updatedBy: v.updatedBy, updatedAt: v.updatedAt ? new Date(v.updatedAt) : undefined } : null;
  }
  async save(uid: string, profile: Omit<StyleProfile, 'version'>, expectedVersion: number, actorUid: string) {
    const current = await this.get(uid);
    const currentVersion = current?.version ?? 0;
    if (currentVersion !== expectedVersion) {
      throw new SpeakUpError('VERSION_CONFLICT', 'The profile was changed by someone else; review the latest version');
    }
    const next: StyleProfile = { ...coerceProfile(profile, expectedVersion + 1), updatedBy: actorUid, updatedAt: new Date() };
    await this.store.set(KV, k(uid, 'profile'), next);
    this.topic.emit(next);
    return next;
  }
  subscribe(uid: string, cb: (p: StyleProfile | null) => void): Unsubscribe {
    void this.get(uid).then(cb);
    return this.topic.on(cb);
  }
  async addIntake(uid: string, text: string, actorUid: string) {
    const list = (await this.store.get<Array<{ text: string; at: number; by: string }>>(KV, k(uid, 'intakes'))) ?? [];
    list.push({ text: text.slice(0, 8000), at: Date.now(), by: actorUid });
    await this.store.set(KV, k(uid, 'intakes'), list.slice(-20));
  }
}

export class LocalPhraseRepository implements PhraseRepository {
  private readonly topic = new Topic<Phrase[]>();
  constructor(private readonly store: LocalStore) {}
  async list(uid: string): Promise<Phrase[]> {
    const all = (await this.store.get<Phrase[]>(KV, k(uid, 'phrases'))) ?? [];
    return [...all].sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updatedAt ? +new Date(b.updatedAt) : 0) - (a.updatedAt ? +new Date(a.updatedAt) : 0));
  }
  private async write(uid: string, list: Phrase[]) {
    await this.store.set(KV, k(uid, 'phrases'), list);
    this.topic.emit(await this.list(uid));
  }
  async upsert(uid: string, phrase: Phrase) {
    const list = (await this.store.get<Phrase[]>(KV, k(uid, 'phrases'))) ?? [];
    const i = list.findIndex((p) => p.id === phrase.id);
    const next = { ...phrase, updatedAt: new Date() };
    if (i >= 0) list[i] = next; else list.push(next);
    await this.write(uid, list);
  }
  async remove(uid: string, id: string) {
    const list = (await this.store.get<Phrase[]>(KV, k(uid, 'phrases'))) ?? [];
    await this.write(uid, list.filter((p) => p.id !== id));
  }
  subscribe(uid: string, cb: (phrases: Phrase[]) => void): Unsubscribe {
    void this.list(uid).then(cb);
    return this.topic.on(cb);
  }
  async addTopicPack(uid: string, pack: { title: string; context: string; phrases: string[] }, actorUid: string) {
    const packs = (await this.store.get<unknown[]>(KV, k(uid, 'topicPacks'))) ?? [];
    packs.push({ ...pack, createdBy: actorUid, createdAt: Date.now() });
    await this.store.set(KV, k(uid, 'topicPacks'), packs.slice(-50));
  }
}

interface StoredInvite { code: string; speakerUid: string; speakerDisplayName: string; role: Role; expiresAt: number }

export class LocalMembershipRepository implements MembershipRepository {
  constructor(private readonly store: LocalStore) {}
  private async invites(): Promise<StoredInvite[]> { return (await this.store.get<StoredInvite[]>(KV, 'invites')) ?? []; }
  async createInvite(i: Invite) {
    const list = await this.invites();
    list.push({ ...i, expiresAt: i.expiresAt.getTime() });
    await this.store.set(KV, 'invites', list);
  }
  async getInvite(code: string): Promise<Invite | null> {
    const hit = (await this.invites()).find((i) => i.code === code);
    return hit ? { ...hit, expiresAt: new Date(hit.expiresAt) } : null;
  }
  /** Atomic in the same sense as the Firestore batch: member + mirror + invite deletion in one write. */
  async redeemInvite(i: Invite, memberUid: string, memberDisplayName: string) {
    const list = await this.invites();
    if (!list.some((x) => x.code === i.code) || i.expiresAt.getTime() <= Date.now()) {
      throw new SpeakUpError('INVITE_INVALID', 'That code is invalid, expired or already used');
    }
    const members = (await this.store.get<Member[]>(KV, k(i.speakerUid, 'members'))) ?? [];
    members.push({ uid: memberUid, role: i.role, displayName: memberDisplayName.slice(0, 60), addedAt: new Date() });
    const speakers = (await this.store.get<Array<{ speakerUid: string; speakerDisplayName: string; role: Role }>>(KV, k(memberUid, 'speakers'))) ?? [];
    speakers.push({ speakerUid: i.speakerUid, speakerDisplayName: i.speakerDisplayName, role: i.role });
    await Promise.all([
      this.store.set(KV, k(i.speakerUid, 'members'), members),
      this.store.set(KV, k(memberUid, 'speakers'), speakers),
      this.store.set(KV, 'invites', list.filter((x) => x.code !== i.code)),
    ]);
  }
  async cancelInvite(code: string) { await this.store.set(KV, 'invites', (await this.invites()).filter((i) => i.code !== code)); }
  async listMembers(speakerUid: string) { return (await this.store.get<Member[]>(KV, k(speakerUid, 'members'))) ?? []; }
  async removeMember(speakerUid: string, memberUid: string) {
    await this.store.set(KV, k(speakerUid, 'members'), (await this.listMembers(speakerUid)).filter((m) => m.uid !== memberUid));
    const speakers = (await this.store.get<Array<{ speakerUid: string }>>(KV, k(memberUid, 'speakers'))) ?? [];
    await this.store.set(KV, k(memberUid, 'speakers'), speakers.filter((s) => s.speakerUid !== speakerUid));
  }
  async listSpeakers(caregiverUid: string) {
    return (await this.store.get<Array<{ speakerUid: string; speakerDisplayName: string; role: Role }>>(KV, k(caregiverUid, 'speakers'))) ?? [];
  }
}

export class LocalMetricsRepository implements MetricsRepository {
  constructor(private readonly store: LocalStore) {}
  async increment(uid: string, day: string, delta: MetricsDelta) {
    const key = k(uid, `metrics:${day}`);
    const cur = (await this.store.get<MetricsDelta>(KV, key)) ?? {};
    const next: Record<string, number> = { ...(cur as Record<string, number>) };
    for (const m of METRICS_KEYS) {
      const v = delta[m];
      if (typeof v === 'number' && v > 0) next[m] = (next[m] ?? 0) + Math.round(v);
    }
    await this.store.set(KV, key, next);
    const days = new Set((await this.store.get<string[]>(KV, k(uid, 'metricDays'))) ?? []);
    days.add(day);
    await this.store.set(KV, k(uid, 'metricDays'), [...days].sort());
  }
  async range(uid: string, from: string, to: string) {
    const days = ((await this.store.get<string[]>(KV, k(uid, 'metricDays'))) ?? []).filter((d) => d >= from && d <= to);
    return Promise.all(days.map(async (day) => ({ day, ...((await this.store.get<MetricsDelta>(KV, k(uid, `metrics:${day}`))) ?? {}) })));
  }
}

export class LocalAccountDataRepository implements AccountDataRepository {
  constructor(private readonly store: LocalStore) {}
  async exportAll(uid: string) {
    const out: Record<string, unknown> = {};
    for (const name of ['settings', 'profile', 'intakes', 'phrases', 'topicPacks', 'members', 'metricDays']) {
      out[name] = (await this.store.get(KV, k(uid, name))) ?? null;
    }
    return out;
  }
  async deleteAll(uid: string) {
    const names = ['settings', 'profile', 'intakes', 'phrases', 'topicPacks', 'members', 'metricDays'];
    const days = (await this.store.get<string[]>(KV, k(uid, 'metricDays'))) ?? [];
    await Promise.all([...names.map((n) => this.store.delete(KV, k(uid, n))), ...days.map((d) => this.store.delete(KV, k(uid, `metrics:${d}`)))]);
    return { deleted: names.length + days.length };
  }
}

/**
 * Demo-mode care signals: same-device only, shared between tabs with BroadcastChannel so a caregiver console
 * open in a second tab sees the Help alert and "is answering" live.
 */
export class LocalCareSignalsRepository implements CareSignalsRepository {
  private readonly alerts = new Topic<CareAlert[]>();
  private readonly presence = new Topic<Presence | null>();
  private readonly channel: BroadcastChannel | null = typeof BroadcastChannel === 'function' ? new BroadcastChannel('speakup-care') : null;
  private recent: CareAlert[] = [];
  private last: Presence | null = null;

  constructor() {
    this.channel?.addEventListener('message', (e: MessageEvent<{ t: 'alert'; a: CareAlert } | { t: 'presence'; p: Presence }>) => {
      if (e.data.t === 'alert') this.pushAlert(e.data.a, false);
      else { this.last = e.data.p; this.presence.emit(this.last); }
    });
  }

  private pushAlert(a: CareAlert, broadcast: boolean) {
    this.recent = [a, ...this.recent].slice(0, 5);
    this.alerts.emit(this.recent);
    if (broadcast) this.channel?.postMessage({ t: 'alert', a });
  }

  async raiseAlert(_uid: string, kind: CareAlert['kind']) {
    this.pushAlert({ id: `a-${Date.now()}`, kind, at: Date.now() }, true);
  }
  subscribeAlerts(_uid: string, cb: (a: CareAlert[]) => void): Unsubscribe {
    cb(this.recent);
    return this.alerts.on(cb);
  }
  async setPresence(_uid: string, composing: boolean) {
    this.last = { composing, at: Date.now() };
    this.presence.emit(this.last);
    this.channel?.postMessage({ t: 'presence', p: this.last });
  }
  subscribePresence(_uid: string, cb: (p: Presence | null) => void): Unsubscribe {
    cb(this.last);
    return this.presence.on(cb);
  }
}
