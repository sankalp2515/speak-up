/**
 * First run (FE-07): who is speaking, the privacy promise, preparing on-device AI (needs a click: Chrome rule),
 * the microphone, done. Every step can be skipped; nothing here blocks talking.
 */
import { useState } from 'react';
import { navigate } from '../../router';
import { useConversation, useServices } from '../../services';
import { Icon } from '../../ui/ui';

export const ONBOARDED_KEY = 'speakup.onboarded';

export function Onboarding() {
  const svc = useServices();
  const st = useConversation();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(svc.displayName);
  const [micState, setMicState] = useState<'idle' | 'ok' | 'denied'>('idle');

  const finish = async () => {
    await svc.saveSettings(st.settings, name.trim() || 'Sam').catch(() => undefined);
    try { localStorage.setItem(ONBOARDED_KEY, '1'); } catch { /* private mode: onboarding shows again next time */ }
    navigate('/');
  };

  const testMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicState('ok');
    } catch { setMicState('denied'); }
  };

  const steps = [
    {
      title: 'Welcome to Speak Up',
      body: <>
        <p className="lead">Speak Up drafts replies to what people say to you, in your own words, in about two seconds. You choose; it speaks.</p>
        <div className="field"><label htmlFor="name">Your first name</label><input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="given-name" /><span className="field__hint">Used in your caregivers’ console and invites.</span></div>
      </>,
    },
    {
      title: 'Your conversations stay on this device',
      body: <ul className="promise">
        <li><Icon name="check" /><span><strong>Nothing is said until you choose.</strong> Replies are drafts you can edit.</span></li>
        <li><Icon name="check" /><span><strong>Listening and drafting run on this laptop.</strong> No server stores what is said.</span></li>
        <li><Icon name="check" /><span><strong>Cloud help only if you allow it,</strong> always with a visible badge. You can turn it off in Settings.</span></li>
      </ul>,
    },
    {
      title: 'Prepare on-device AI',
      body: <>
        <p className="lead">Gemini Nano runs inside Chrome on your own computer. The first setup can take a few minutes; after that it works offline.</p>
        {st.modelDownloadProgress != null && <div className="progress" style={{ '--p': st.modelDownloadProgress } as React.CSSProperties}><i /></div>}
        {st.deviceAvailability === 'available'
          ? <p className="banner"><Icon name="check" />{svc.mode === 'demo' ? 'Demo AI ready: replays of real Gemini Nano runs, plus your phrases. Connect Firebase for live on-device replies.' : 'Ready on this device.'}</p>
          : st.deviceAvailability === 'unavailable'
            ? <p className="banner banner--warn"><Icon name="info" />This computer can’t run it. Replies will come from the cloud if you allow it, or from your phrases.</p>
            : <button className="btn btn--primary" onClick={() => void svc.conversation.warmUp()} aria-busy={st.modelDownloadProgress != null}><Icon name="spark" />Prepare on-device AI</button>}
      </>,
    },
    {
      title: 'Let Speak Up hear the other person',
      body: <>
        <p className="lead">Press Listen when someone talks to you. You can always type what they said instead.</p>
        {micState === 'ok' && <p className="banner"><Icon name="check" />Microphone works.</p>}
        {micState === 'denied' && <p className="banner banner--warn"><Icon name="info" />The microphone is blocked. Allow it from the address bar, or type what was said.</p>}
        {micState === 'idle' && <button className="btn btn--secondary" onClick={() => void testMic()}><Icon name="mic" />Allow the microphone</button>}
      </>,
    },
  ];
  const s = steps[step]!;
  const last = step === steps.length - 1;

  return (
    <div className="onboarding">
      <div className="onboarding__card card">
        <p className="mono muted">Step {step + 1} of {steps.length}</p>
        <div className="progress" aria-hidden="true"><i style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
        <h1 tabIndex={-1}>{s.title}</h1>
        {s.body}
        <div className="row onboarding__actions">
          {step > 0 && <button className="btn btn--ghost" onClick={() => setStep(step - 1)}>Back</button>}
          <span style={{ flex: 1 }} />
          {!last && <button className="btn btn--ghost" onClick={() => void finish()}>Skip setup</button>}
          <button className="btn btn--primary" onClick={() => (last ? void finish() : setStep(step + 1))}>{last ? 'Start talking' : 'Continue'}<Icon name="arrow" /></button>
        </div>
      </div>
    </div>
  );
}
