/** Voice answers for Prepare: browser speech recognition (on-device where Chrome supports it), text only. */
import { useEffect, useRef, useState } from 'react';
import { WebSpeechInput } from '@speakup/platform-web/speech';

export function useDictation(onText: (text: string) => void) {
  const rec = useRef<WebSpeechInput | null>(null);
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const cb = useRef(onText);
  cb.current = onText;

  useEffect(() => {
    const r = new WebSpeechInput(navigator.language || 'en-US');
    rec.current = r;
    void r.mode().then((m) => setSupported(m !== 'none'));
    return () => r.stop();
  }, []);

  const toggle = () => {
    const r = rec.current;
    if (!r) return;
    if (on) { r.stop(); setOn(false); return; }
    let finalText = '';
    r.start(
      (e) => {
        if (e.isFinal) { finalText = `${finalText} ${e.text}`.trim(); cb.current(finalText); }
        else cb.current(`${finalText} ${e.text}`.trim());
      },
      () => setOn(false),
    );
    setOn(true);
  };
  return { supported, on, toggle };
}
