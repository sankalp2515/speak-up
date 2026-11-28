/** Data rights (BE-22): export everything as one file; erase everything, server first, then this device. */
import { useState } from 'react';
import { ERASE_CONFIRMATION } from '@speakup/core';
import { useServices } from '../../services';
import { Icon, downloadText, errorText, useToast } from '../../ui/ui';

export function DataScreen() {
  const svc = useServices();
  const toast = useToast();
  const [confirmText, setConfirmText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    try { downloadText(`speakup-export-${new Date().toISOString().slice(0, 10)}.json`, await svc.account.exportAll(svc.speakerUid)); toast('Export downloaded'); }
    catch (e) { toast(errorText(e)); }
  };
  const erase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await svc.account.eraseEverything(svc.speakerUid, confirmText);
      await svc.deleteIdentity().catch(() => undefined);
      try { localStorage.clear(); } catch { /* ignore */ }
      location.replace(location.pathname + '#/welcome');
      location.reload();
    } catch (x) { setErr(errorText(x)); setBusy(false); }
  };

  return (
    <div className="grid2">
      <section className="card" aria-labelledby="exp-h">
        <div><h2 id="exp-h">Export everything</h2><p className="muted">One file with your settings, profile, phrases, caregiver links, daily counts and the log of what you said.</p></div>
        <div><button className="btn btn--primary" onClick={() => void exportAll()}><Icon name="download" />Download my data</button></div>
        <ul className="promise">
          <li><Icon name="check" /><span><strong>On this device:</strong> the log of what you said, the reply cache.</span></li>
          <li><Icon name="check" /><span><strong>{svc.mode === 'firebase' ? 'In your Firebase account' : 'In this browser (demo mode)'}:</strong> settings, profile, phrases, caregivers, counts without words.</span></li>
          <li><Icon name="check" /><span><strong>Never stored anywhere:</strong> recordings of conversations.</span></li>
        </ul>
      </section>
      <section className="card card--danger" aria-labelledby="del-h">
        <div><h2 id="del-h">Erase everything</h2><p className="muted">Deletes your profile, phrases, caregiver links and counts, then everything on this device. It can’t be undone.</p></div>
        <form className="page-stack" onSubmit={erase} noValidate>
          <div className="field">
            <label htmlFor="confirm">Type {ERASE_CONFIRMATION} to confirm</label>
            <input id="confirm" className="input mono-input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" aria-invalid={!!err} aria-describedby={err ? 'del-err' : undefined} />
            {err && <span id="del-err" className="field__error">{err}</span>}
          </div>
          <div><button className="btn btn--danger" type="submit" aria-busy={busy}><Icon name="trash" />Erase everything</button></div>
        </form>
      </section>
    </div>
  );
}
