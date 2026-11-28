/** Settings (FE-06): suggestions, privacy, voice, access method. Saved instantly; works offline. */
import { useMemo } from 'react';
import type { Settings } from '@speakup/core';
import { useConversation, useServices } from '../../services';
import { Icon, Toggle, useToast } from '../../ui/ui';

export function SettingsScreen() {
  const svc = useServices();
  const st = useConversation();
  const toast = useToast();
  const s = st.settings;
  const voices = useMemo(() => svc.speechOut.voices(), [svc]);
  const save = (patch: Partial<Settings>) => void svc.saveSettings({ ...s, ...patch }).catch(() => toast('Could not save. It will retry when you are back online.'));

  return (
    <div className="grid2">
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
          <button type="button" aria-pressed={s.accessMethod === 'switch'} onClick={() => save({ accessMethod: 'switch' })}>One switch</button>
        </div>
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
