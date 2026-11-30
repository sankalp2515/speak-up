/**
 * Web Speech adapters.
 * Input: Chrome on-device recognition (`processLocally`, Chrome 139+) when available → partner speech
 * never leaves the device; falls back to browser (remote) recognition; 'none' if unsupported.
 * Output: speechSynthesis, preferring local (offline-capable) voices.
 */
import type { SpeechInputPort, SpeechOutputPort, TranscriptEvent, VoiceInfo } from '@speakup/core';

/* Minimal typings for the (still-evolving) Web Speech API surface we use. */
interface SRResultAlt { transcript: string }
interface SRResult { isFinal: boolean; 0: SRResultAlt; length: number }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SRInstance {
  lang: string; continuous: boolean; interimResults: boolean; processLocally?: boolean;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
interface SRConstructor {
  new (): SRInstance;
  available?: (opts: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (opts: { langs: string[]; processLocally?: boolean }) => Promise<boolean>;
}

function getSR(): SRConstructor | undefined {
  const g = globalThis as unknown as { SpeechRecognition?: SRConstructor; webkitSpeechRecognition?: SRConstructor };
  return g.SpeechRecognition ?? g.webkitSpeechRecognition;
}

export class WebSpeechInput implements SpeechInputPort {
  private rec: SRInstance | null = null;
  private wantListening = false;
  private local = false;
  private restarts = 0;
  listening = false;

  constructor(private readonly lang = 'en-US') {}

  async mode(): Promise<'local' | 'remote' | 'none'> {
    const SR = getSR();
    if (!SR) return 'none';
    if (SR.available) {
      try {
        const a = await SR.available({ langs: [this.lang], processLocally: true });
        this.local = a === 'available';
        if (this.local) return 'local';
      } catch {
        /* fall through */
      }
    }
    return 'remote';
  }

  /** Downloads the on-device language pack (call from a user gesture). */
  async installLocal(): Promise<boolean> {
    const SR = getSR();
    if (!SR?.install) return false;
    try {
      this.local = await SR.install({ langs: [this.lang], processLocally: true });
      return this.local;
    } catch {
      return false;
    }
  }

  start(onEvent: (e: TranscriptEvent) => void, onError: (e: Error) => void): void {
    const SR = getSR();
    if (!SR) {
      onError(new Error('Speech recognition is not supported in this browser'));
      return;
    }
    this.wantListening = true;
    this.restarts = 0;
    const rec = new SR();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    if (this.local) rec.processLocally = true;

    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        const text = r[0].transcript.trim();
        if (!text) continue;
        if (r.isFinal) onEvent({ text, isFinal: true });
        else interim += (interim ? ' ' : '') + text;
      }
      if (interim) onEvent({ text: interim, isFinal: false });
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return; // benign; onend restarts
      this.wantListening = false;
      this.listening = false;
      onError(new Error(`Speech recognition error: ${e.error}`));
    };
    rec.onend = () => {
      // Chrome ends continuous sessions after silence; transparently restart (bounded) while wanted.
      if (this.wantListening && this.restarts < 50) {
        this.restarts++;
        try {
          rec.start();
          return;
        } catch {
          /* fall through */
        }
      }
      this.listening = false;
    };
    this.rec = rec;
    rec.start();
    this.listening = true;
  }

  stop(): void {
    this.wantListening = false;
    this.listening = false;
    try {
      this.rec?.stop();
    } catch {
      /* already stopped */
    }
    this.rec = null;
  }
}

export class WebSpeechOutput implements SpeechOutputPort {
  private get synth(): SpeechSynthesis | undefined {
    return (globalThis as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  }

  voices(): VoiceInfo[] {
    return (this.synth?.getVoices() ?? []).map((v) => ({ uri: v.voiceURI, name: v.name, lang: v.lang, local: v.localService }));
  }

  speak(text: string, opts: { voiceURI?: string; rate?: number }): Promise<void> {
    const synth = this.synth;
    if (!synth) return Promise.reject(new Error('Speech synthesis is not supported'));
    synth.cancel(); // never queue: the latest choice wins
    return new Promise((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      u.voice = voices.find((v) => v.voiceURI === opts.voiceURI)
        ?? voices.find((v) => v.localService && v.lang.startsWith('en'))
        ?? null;
      u.rate = opts.rate ?? 1;
      // Watchdog: Chrome sometimes never fires onend (long text, background tab, audio device changes). The speaker
      // must never be left stuck in "speaking", so after the expected duration plus a margin we treat it as done.
      const expectedMs = Math.max(2500, (text.length * 85) / Math.max(0.5, u.rate)) + 4000;
      let settled = false;
      const done = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
      const timer = setTimeout(() => done(resolve), expectedMs);
      u.onend = () => done(resolve);
      u.onerror = (e) => done(() => (e.error === 'canceled' || e.error === 'interrupted' ? resolve() : reject(new Error(`Speech synthesis error: ${e.error}`))));
      synth.speak(u);
    });
  }

  cancel(): void {
    this.synth?.cancel();
  }
}
