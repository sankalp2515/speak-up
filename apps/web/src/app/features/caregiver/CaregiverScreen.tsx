/**
 * Caregiver console (FE-09, BE-15/16/20): invite with a one-time code, join with it, turn notes into a style
 * profile (cloud Gemini; in demo mode a local extractor, said on screen), review and save with version checks,
 * prepare phrase packs, see members and content-free usage.
 */
import { useEffect, useState } from 'react';
import { EMPTY_PROFILE, type Invite, type Member, type StyleProfile, type MetricsDelta } from '@speakup/core';
import { useConversation, useServices } from '../../services';
import { EmptyState, Icon, errorText, useToast } from '../../ui/ui';
import { CareStatus } from './CareStatus';
import { CareAgent } from './CareAgent';

type Draft = Omit<StyleProfile, 'version'>;
const fmtCode = (c: string) => c.replace(/(.{4})(.{4})(.{2})/, '$1 $2 $3');

export function CaregiverScreen() {
  const svc = useServices();
  const st = useConversation();
  const toast = useToast();
  const [me, setMe] = useState(svc.identity.user());
  useEffect(() => svc.identity.onChange(setMe), [svc]);
  // A caregiver session: signed in with Google as someone other than this device's speaker.
  const caregiverSession = !!me && !me.isAnonymous && me.uid !== svc.speakerUid;
  const [speakers, setSpeakers] = useState<Array<{ speakerUid: string; speakerDisplayName: string }>>([]);
  const [target, setTarget] = useState(svc.speakerUid);
  const [targetProfile, setTargetProfile] = useState<StyleProfile | null>(null);
  const uid = target;
  const targetName = uid === svc.speakerUid ? svc.displayName : speakers.find((x) => x.speakerUid === uid)?.speakerDisplayName ?? 'the speaker';
  useEffect(() => {
    if (!caregiverSession || !me) return;
    void svc.members.listSpeakers(me.uid).then((list) => { setSpeakers(list); if (list[0]) setTarget(list[0].speakerUid); }).catch(() => setSpeakers([]));
  }, [caregiverSession, me, svc]);
  useEffect(() => {
    if (uid === svc.speakerUid) { setTargetProfile(null); return; }
    void svc.profiles.current(uid).then(setTargetProfile).catch(() => setTargetProfile(null));
  }, [uid, svc]);

  const [invite, setInvite] = useState<Invite | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [code, setCode] = useState('');
  const [joinName, setJoinName] = useState('Priya');
  const [joinErr, setJoinErr] = useState<string | null>(null);
  const [notes, setNotes] = useState('Sam is 58, a retired history teacher. His wife Priya and daughter Maya visit most days. He loves cricket and black coffee, and follows Lancashire. Dry humour; says “Righto” and “Cracking”. Keep replies short and warm.');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<'invite' | 'join' | 'draft' | 'save' | 'pack' | null>(null);
  const [packTitle, setPackTitle] = useState('Neurology appointment');
  const [packContext, setPackContext] = useState('Monthly ALS clinic visit: breathing, swallowing, sleep, medication questions.');
  const [pack, setPack] = useState<string[] | null>(null);
  const [usage, setUsage] = useState<MetricsDelta & { days: number } | null>(null);

  const reloadMembers = () => void svc.members.listMembers(uid).then(setMembers).catch(() => setMembers([]));
  useEffect(() => {
    reloadMembers();
    const to = new Date(); const from = new Date(Date.now() - 6 * 86_400_000);
    const key = (d: Date) => d.toISOString().slice(0, 10);
    void svc.metricsRepo.range(uid, key(from), key(to)).then((rows) => {
      const sum: Record<string, number> = {};
      rows.forEach((r) => Object.entries(r).forEach(([k, v]) => { if (typeof v === 'number') sum[k] = (sum[k] ?? 0) + v; }));
      setUsage({ ...(sum as MetricsDelta), days: rows.length });
    }).catch(() => setUsage(null));
  }, [svc, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async <T,>(kind: NonNullable<typeof busy>, fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(kind);
    try { return await fn(); } catch (e) { toast(errorText(e)); return undefined; } finally { setBusy(null); }
  };

  const createInvite = () => run('invite', async () => setInvite(await svc.invites.create(uid, svc.displayName)));
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinErr(null);
    setBusy('join');
    try {
      const signedIn = caregiverSession ? me! : await svc.identity.signInWithGoogle();
      const joined = await svc.invites.redeem(code, signedIn.uid, joinName.trim() || signedIn.displayName || 'Caregiver');
      setCode(''); setInvite(null); reloadMembers();
      const list = await svc.members.listSpeakers(signedIn.uid).catch(() => []);
      setSpeakers(list); setTarget(joined.speakerUid);
      toast(`${joinName || 'Caregiver'} joined ${svc.displayName}’s circle`);
    } catch (x) { setJoinErr(errorText(x)); } finally { setBusy(null); }
  };
  const buildDraft = () => run('draft', async () => {
    const cg = await svc.caregiverUid();
    const p = await svc.profiles.buildDraft(uid, notes, cg);
    const { version: _v, ...rest } = p as StyleProfile;
    setDraft(rest);
  });
  const save = () => run('save', async () => {
    if (!draft) return;
    const cg = await svc.caregiverUid();
    await svc.profiles.save(uid, draft, shownProfile?.version ?? 0, cg);
    if (uid !== svc.speakerUid) setTargetProfile(await svc.profiles.current(uid));
    setDraft(null);
    toast('Profile saved. Talk uses it right away, offline too.');
  });
  const buildPack = () => run('pack', async () => {
    const cg = await svc.caregiverUid();
    setPack(await svc.phrases.buildTopicPack(uid, packTitle, packContext, shownProfile ?? st.profile, cg, 10));
    toast('Phrase pack saved to Sam’s phrases');
  });

  const shownProfile = uid === svc.speakerUid ? st.profile : targetProfile;
  const profile = shownProfile?.version ? shownProfile : null;
  const turns = usage?.turns ?? 0;
  const deviceShare = usage && (usage.deviceCount ?? 0) + (usage.cloudCount ?? 0) + (usage.phrasebankCount ?? 0) + (usage.cacheCount ?? 0) > 0
    ? Math.round(((usage.deviceCount ?? 0) + (usage.cacheCount ?? 0)) / ((usage.deviceCount ?? 0) + (usage.cloudCount ?? 0) + (usage.phrasebankCount ?? 0) + (usage.cacheCount ?? 0)) * 100) : null;
  const avgDevice = usage?.deviceCount ? Math.round((usage.deviceLatencyMsSum ?? 0) / usage.deviceCount) : null;

  return (
    <div className="page-stack">
      {svc.mode === 'demo' && <p className="banner"><Icon name="info" />Demo mode: the circle lives on this device and profiles are drafted by a local extractor. Connect Firebase for Google sign-in, sync across devices and cloud Gemini.</p>}

      <div className="grid2">
        <section className="card" aria-labelledby="inv-h">
          <div><h2 id="inv-h">Invite a caregiver</h2><p className="muted">A one-time code, valid for 24 hours. Caregivers can edit the profile and phrases, never see conversations.</p></div>
          {invite ? (
            <div className="invite">
              <p className="invite__code" aria-label={`Invite code ${invite.code.split('').join(' ')}`}>{fmtCode(invite.code)}</p>
              <p className="muted">Expires {invite.expiresAt.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              <div className="row">
                <button className="btn btn--secondary" onClick={() => void navigator.clipboard?.writeText(invite.code).then(() => toast('Code copied'))}><Icon name="copy" />Copy code</button>
                <button className="btn btn--ghost" onClick={() => void svc.invites.cancel(invite.code).then(() => setInvite(null))}>Cancel invite</button>
              </div>
            </div>
          ) : <button className="btn btn--primary" onClick={() => void createInvite()} aria-busy={busy === 'invite'}><Icon name="plus" />Create an invite code</button>}
          <h3>Circle</h3>
          {members.length === 0 ? <p className="muted">No caregivers yet.</p> : (
            <ul className="list">{members.map((m) => (
              <li key={m.uid}><span className="avatar" aria-hidden="true">{m.displayName.slice(0, 1).toUpperCase()}</span><span style={{ flex: 1 }}>{m.displayName}<span className="muted"> · {m.role === 'slp' ? 'speech therapist' : 'caregiver'}</span></span>
                <button className="btn btn--ghost" onClick={() => void svc.members.removeMember(uid, m.uid).then(reloadMembers)}>Remove</button></li>
            ))}</ul>
          )}
        </section>

        <section className="card card--surface" aria-labelledby="join-h">
          <div><h2 id="join-h">Join as a caregiver</h2><p className="muted">On your own phone or laptop (or a private window): sign in with Google, then enter the code the speaker shows you.</p></div>
          {caregiverSession ? (
            <p className="banner"><Icon name="check" />Signed in as <strong>&nbsp;{me?.displayName || me?.email || 'caregiver'}</strong>{me?.email ? <span className="muted">&nbsp;· {me.email}</span> : null}</p>
          ) : (
            <button type="button" className="btn btn--secondary google-btn" onClick={() => void run('join', async () => { await svc.identity.signInWithGoogle(); })} aria-busy={busy === 'join'}>
              <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Sign in with Google
            </button>
          )}
          <form onSubmit={join} className="page-stack" noValidate>
            <div className="field"><label htmlFor="cg-name">Your name</label><input id="cg-name" className="input" value={joinName} onChange={(e) => setJoinName(e.target.value)} maxLength={60} autoComplete="name" /></div>
            <div className="field">
              <label htmlFor="code">Invite code</label>
              <input id="code" className="input mono-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="7KQ2 M9XA RT" autoComplete="one-time-code" aria-invalid={!!joinErr} aria-describedby={joinErr ? 'code-err' : undefined} />
              {joinErr && <span id="code-err" className="field__error">{joinErr}</span>}
            </div>
            <button className="btn btn--primary" type="submit" aria-busy={busy === 'join'}>Join the circle</button>
          </form>
        </section>
      </div>

      {caregiverSession && speakers.length > 0 && (
        <div className="banner" role="region" aria-label="Speaker you are helping">
          <Icon name="care" />
          <label htmlFor="who" style={{ fontWeight: 500 }}>Helping</label>
          <select id="who" className="select" style={{ width: 'auto' }} value={uid} onChange={(e) => setTarget(e.target.value)}>
            {speakers.map((x) => <option key={x.speakerUid} value={x.speakerUid}>{x.speakerDisplayName}</option>)}
          </select>
        </div>
      )}

      <CareStatus speakerUid={uid} name={targetName} />
      <CareAgent speakerUid={uid} name={targetName} />

      <section className="card" aria-labelledby="prof-h">
        <div className="card__head">
          <div><h2 id="prof-h">Teach Speak Up how {targetName} talks</h2><p className="muted">Write a few lines once. {svc.mode === 'firebase' ? 'Cloud Gemini' : 'The demo extractor'} turns them into a short profile that the laptop uses offline.</p></div>
          {profile && <span className="badge">Version {profile.version}</span>}
        </div>
        {!draft ? (
          <div className="grid2">
            <div className="field">
              <label htmlFor="notes">Notes about {svc.displayName}</label>
              <textarea id="notes" className="textarea" rows={7} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={8000} />
              <span className="field__hint">People, interests, phrases they use, how they like to sound. Never medical records.</span>
              <div><button className="btn btn--primary" onClick={() => void buildDraft()} aria-busy={busy === 'draft'} disabled={!notes.trim()}><Icon name="spark" />{busy === 'draft' ? 'Drafting the profile…' : 'Draft the profile'}</button></div>
            </div>
            <ProfileView profile={profile ?? { ...EMPTY_PROFILE }} empty={!profile} />
          </div>
        ) : (
          <div className="page-stack">
            <p className="banner"><Icon name="info" />Review before saving. Nothing reaches Talk until you press Save.</p>
            <div className="grid2">
              <div className="field"><label htmlFor="d-sum">Summary</label><textarea id="d-sum" className="textarea" rows={4} maxLength={600} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} /></div>
              <div className="page-stack">
                <div className="field"><label htmlFor="d-tone">Tone</label><input id="d-tone" className="input" value={draft.tone} maxLength={80} onChange={(e) => setDraft({ ...draft, tone: e.target.value })} /></div>
                <div className="field"><label htmlFor="d-int">Interests (comma separated)</label><input id="d-int" className="input" value={draft.interests.join(', ')} onChange={(e) => setDraft({ ...draft, interests: e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20) })} /></div>
              </div>
              <div className="field"><label htmlFor="d-ppl">People (one per line: name, relation)</label><textarea id="d-ppl" className="textarea" rows={3} value={draft.people.map((p) => `${p.name}, ${p.relation}`).join('\n')} onChange={(e) => setDraft({ ...draft, people: e.target.value.split('\n').map((l) => { const [name = '', relation = ''] = l.split(',').map((x) => x.trim()); return { name, relation }; }).filter((p) => p.name).slice(0, 20) })} /></div>
              <div className="field"><label htmlFor="d-sig">Things they say (one per line)</label><textarea id="d-sig" className="textarea" rows={3} value={draft.signaturePhrases.join('\n')} onChange={(e) => setDraft({ ...draft, signaturePhrases: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20) })} /></div>
            </div>
            <div className="row"><button className="btn btn--primary" onClick={() => void save()} aria-busy={busy === 'save'}><Icon name="check" />Save profile</button><button className="btn btn--ghost" onClick={() => setDraft(null)}>Discard draft</button></div>
          </div>
        )}
      </section>

      <div className="grid2">
        <section className="card" aria-labelledby="pack-h">
          <div><h2 id="pack-h">Prepare phrases for an appointment</h2><p className="muted">Ready-made lines for a situation, saved to {svc.displayName}’s phrases so they work offline.</p></div>
          <div className="field"><label htmlFor="p-title">Situation</label><input id="p-title" className="input" value={packTitle} onChange={(e) => setPackTitle(e.target.value)} maxLength={60} /></div>
          <div className="field"><label htmlFor="p-ctx">What will happen</label><textarea id="p-ctx" className="textarea" rows={3} value={packContext} onChange={(e) => setPackContext(e.target.value)} maxLength={500} /></div>
          <div><button className="btn btn--secondary" onClick={() => void buildPack()} aria-busy={busy === 'pack'}><Icon name="spark" />Build the phrase pack</button></div>
          {svc.mode === 'demo' && <p className="field__hint">Phrase packs use cloud Gemini, so they need a Firebase project.</p>}
          {pack && <ul className="list">{pack.map((p) => <li key={p}>{p}</li>)}</ul>}
        </section>
        <section className="card card--surface" aria-labelledby="use-h">
          <div><h2 id="use-h">The last 7 days</h2><p className="muted">Counts only. No words are ever stored or shown here.</p></div>
          {!usage || !turns ? <EmptyState title="No conversations yet">Counts appear after {svc.displayName} uses Talk.</EmptyState> : (
            <div className="stats stats--2">
              <div className="stat"><span className="stat__n">{turns}</span><span className="muted">lines spoken</span></div>
              <div className="stat"><span className="stat__n">{Math.round((((usage.accepted ?? 0) + (usage.edited ?? 0)) / turns) * 100)}%</span><span className="muted">from drafted replies</span></div>
              <div className="stat"><span className="stat__n">{deviceShare ?? '–'}%</span><span className="muted">answered on the device</span></div>
              <div className="stat"><span className="stat__n">{avgDevice ? `${(avgDevice / 1000).toFixed(1)} s` : '–'}</span><span className="muted">average on-device reply</span></div>
            </div>
          )}
          {!!usage && ((usage.prepAnswers ?? 0) > 0 || (usage.prepRecalls ?? 0) > 0) && (
            <p className="muted">{svc.displayName} prepared {usage.prepAnswers ?? 0} answers and practised {usage.prepRecalls ?? 0} with less help this week. You never see the answers.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function ProfileView({ profile, empty }: { profile: StyleProfile; empty: boolean }) {
  if (empty) return <EmptyState title="No profile yet">Until there is one, replies are friendly but generic.</EmptyState>;
  return (
    <div className="profile-view">
      <p>{profile.summary}</p>
      {profile.people.length > 0 && <p><span className="muted">People </span>{profile.people.map((p) => `${p.name} (${p.relation})`).join(' · ')}</p>}
      {profile.interests.length > 0 && <p><span className="muted">Interests </span>{profile.interests.join(', ')}</p>}
      {profile.signaturePhrases.length > 0 && <p><span className="muted">Says </span>{profile.signaturePhrases.map((s) => `“${s}”`).join(' · ')}</p>}
      {profile.tone && <p><span className="muted">Tone </span>{profile.tone}</p>}
    </div>
  );
}
