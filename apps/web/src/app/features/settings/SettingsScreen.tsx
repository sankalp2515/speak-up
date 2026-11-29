/** Settings (FE-06): suggestions, privacy, voice, access method. Saved instantly; works offline. */
import { useEffect, useMemo, useState } from 'react';
import type { Settings } from '@speakup/core';
import { useConversation, useServices } from '../../services';
import { Icon, Toggle, useToast } from '../../ui/ui';
import { PRESENCE_KEY, presenceEnabled } from '../talk/usePresence';

export function SettingsScreen() {
  const svc = useServices();
  const st = useConversation();
  const toast = useToast();
  const s = st.settings;
  const voices = useMemo(() => svc.speechOut.voices(), [svc]);
  const [me, setMe] = useState(svc.identity.user());
  useEffect(() => svc.identity.onChange(setMe), [svc]);
  const [linking, setLinking] = useState(false);
  const [sharePresence, setSharePresence] = useState(presenceEnabled());
  const togglePresence = (v: boolean) => { setSharePresence(v); try { localStorage.setItem(PRESENCE_KEY, v ? '1' : '0'); } catch { /* private mode */ } };
  const link = async () => {
    setLinking(true);
    try { await svc.identity.linkGoogle(); toast('Google account linked. Your data now follows you to other devices.'); }
    catch (e) { toast((e as Error).message || 'Could not link the Google account'); } finally { setLinking(false); }
  };
  const save = (patch: Partial<Settings>) => void svc.saveSettings({ ...s, ...patch }).catch(() => toast('Could not save. It will retry when you are back online.'));

  return (
    <div className="grid2">
      <section className="card" aria-labelledby="acct-h" style={{ gridColumn: '1 / -1' }}>
        <div className="card__head">
          <div>
            <h2 id="acct-h">Account</h2>
            <p className="muted">{me && !me.isAnonymous
              ? <>Signed in as <strong>{me.displayName || me.email || 'you'}</strong>{me.email ? ` · ${me.email}` : ''}. Your settings, profile and phrases follow you to any device.</>
              : <>Using Speak Up on this device without an account. Link Google to keep your profile and phrases if this device is lost, and to use them on another computer. What you say still never leaves the device.</>}</p>
          </div>
          {!(me && !me.isAnonymous) && (
            <button className="btn btn--secondary" onClick={() => void link()} aria-busy={linking}>
              <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Link Google account
            </button>
          )}
        </div>
      </section>
      <section className="card" aria-labelledby="sug-h">
        <h2 id="sug-h">Replies</h2>
        <div>
          <Toggle label="Suggest replies" hint="Turn off to use only typing and your phrases." checked={s.suggestionsEnabled} onChange={(v) => save({ suggestionsEnabled: v })} />
          <div className="switch-row">
            <div className="switch-row__text"><span style={{ fontWeight: 500 }}>Replies to show</span><span className="field__hint">Fewer replies are quicker to scan.</span></div>
            <div className="segmented" role="group" aria-label="Replies to show">
              {[2, 3, 4, 5, 6].map((n) => <button key={n} type="button" aria-pressed={s.replyCount === n} onClick={() => save({ replyCount: n })}>{n}</button>)}
            </div>
          </div>
        </div>
      </section>

      <section className="card" aria-labelledby="priv-h">
        <h2 id="priv-h">Privacy</h2>
        <div>
          <Toggle label="Strict local" hint="Conversation never leaves this device, even if on-device AI is unavailable." checked={s.strictLocal} onChange={(v) => save({ strictLocal: v })} />
          <Toggle label="Allow cloud help" hint="When this device can’t draft, Gemini in the cloud may. Always shown with a Cloud badge." checked={s.allowCloud && !s.strictLocal} disabled={s.strictLocal} onChange={(v) => save({ allowCloud: v })} />
        </div>
          <Toggle label="Show my circle when I’m answering" hint="Caregivers see “answering…” while you compose, so nobody talks over you. Only that signal is shared, never your words." checked={sharePresence} onChange={togglePresence} />
        <p className="banner"><Icon name="data" />What you say is never stored on a server. Export or erase everything in Your data.</p>
      </section>

      <section className="card" aria-labelledby="voice-h">
        <h2 id="voice-h">Voice</h2>
        <div className="field">
          <label htmlFor="voice">Speaking voice</label>
          <select id="voice" className="select" value={s.voiceURI} onChange={(e) => save({ voiceURI: e.target.value })}>
            <option value="">Browser default</option>
            {voices.map((v) => <option key={v.uri} value={v.uri}>{v.name}{v.local ? ' (on this device)' : ''} · {v.lang}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rate">Speed: {s.rate.toFixed(1)}×</label>
          <input id="rate" type="range" min={0.5} max={2} step={0.1} value={s.rate} onChange={(e) => save({ rate: Number(e.target.value) })} />
        </div>
        <button className="btn btn--secondary" onClick={() => void svc.speechOut.speak('This is how I will sound.', { voiceURI: s.voiceURI || undefined, rate: s.rate })}><Icon name="speak" />Hear a sample</button>
      </section>

      <section className="card" aria-labelledby="access-h">
        <h2 id="access-h">How you control it</h2>
        <div className="segmented" role="group" aria-label="Access method">
          <button type="button" aria-pressed={s.accessMethod === 'pointer'} onClick={() => save({ accessMethod: 'pointer' })}>Touch, mouse or eyes</button>
          <button type="button" aria-pressed={s.accessMethod === 'dwell'} onClick={() => save({ accessMethod: 'dwell' })}>Dwell (eye gaze, head mouse)</button>
          <button type="button" aria-pressed={s.accessMethod === 'head'} onClick={() => save({ accessMethod: 'head' })}>Head (webcam)</button>
          <button type="button" aria-pressed={s.accessMethod === 'switch'} onClick={() => save({ accessMethod: 'switch' })}>One switch</button>
        </div>
        {s.accessMethod === 'head' && (
          <div className="field">
            <label htmlFor="dwell-h">Dwell time: {(s.scanIntervalMs / 1000).toFixed(1)} s</label>
            <input id="dwell-h" type="range" min={500} max={3000} step={100} value={Math.min(3000, s.scanIntervalMs)} onChange={(e) => save({ scanIntervalMs: Number(e.target.value) })} />
            <span className="field__hint">Move your head to move the pointer; rest on a button to choose it. The camera is processed in this browser and never leaves the laptop. Press Recenter (top bar) while looking at the middle of the screen.</span>
          </div>
        )}
        {s.accessMethod === 'dwell' && (
          <div className="field">
            <label htmlFor="dwell">Dwell time: {(s.scanIntervalMs / 1000).toFixed(1)} s</label>
            <input id="dwell" type="range" min={500} max={3000} step={100} value={Math.min(3000, s.scanIntervalMs)} onChange={(e) => save({ scanIntervalMs: Number(e.target.value) })} />
            <span className="field__hint">Rest the pointer on anything to choose it. Works with eye trackers and head mice that move the mouse pointer. A ring fills while you dwell; look away to cancel.</span>
          </div>
        )}
        {s.accessMethod === 'switch' && (
          <div className="field">
            <label htmlFor="scan">Scan speed: {(s.scanIntervalMs / 1000).toFixed(1)} s per step</label>
            <input id="scan" type="range" min={500} max={5000} step={100} value={s.scanIntervalMs} onChange={(e) => save({ scanIntervalMs: Number(e.target.value) })} />
            <span className="field__hint">In Talk a highlight moves through the controls; press your switch (Space or Enter) to choose.</span>
          </div>
        )}
      </section>
    </div>
  );
}
