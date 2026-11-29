/**
 * Help (safety, docs/PRODUCT-DEPTH.md #6): always in the top bar, one press. Speaks "I need help" aloud for
 * whoever is in the room and alerts every caregiver in the circle (content-free: a kind and a time).
 * A short cooldown prevents a tremor from sending a burst of alerts; it never blocks speaking again.
 */
import { useRef, useState } from 'react';
import { useServices } from '../../services';
import { Icon, useToast } from '../../ui/ui';
import './help.css';

export const HELP_LINE = 'I need help, please come.';

export function HelpButton() {
  const svc = useServices();
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const lastAlert = useRef(0);

  const press = () => {
    void svc.conversation.speakPhrase(HELP_LINE);
    setSent(true);
    setTimeout(() => setSent(false), 4000);
    if (Date.now() - lastAlert.current < 30_000) return; // already alerted: speaking again is enough
    lastAlert.current = Date.now();
    svc.care.raiseAlert(svc.speakerUid, 'help')
      .then(() => toast(svc.mode === 'demo' ? 'Help alert sent to the caregiver console on this device.' : 'Your caregivers have been alerted.'))
      .catch(() => toast('Could not alert caregivers (offline?). Help was spoken aloud.'));
  };

  return (
    <button type="button" className="help-btn" data-sent={sent ? '' : undefined} onClick={press} aria-label="Help: say I need help and alert my caregivers">
      <Icon name={sent ? 'check' : 'help'} size={18} />{sent ? 'Help sent' : 'Help'}
    </button>
  );
}
