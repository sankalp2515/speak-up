/** Quick phrases (BE-17) and learned phrases (BE-21): add, pin, remove, speak with one tap. */
import { useState } from 'react';
import { useConversation, useServices } from '../../services';
import { EmptyState, Icon, errorText, useToast } from '../../ui/ui';

const CATEGORIES = ['', 'answer', 'feelings', 'needs', 'social', 'repair'];

export function PhrasesScreen() {
  const svc = useServices();
  const st = useConversation();
  const toast = useToast();
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const learned = svc.conversation.learnedPhrases();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await svc.phrases.add(svc.speakerUid, text, category);
      setText('');
      toast('Phrase saved');
    } catch (x) { setErr(errorText(x)); }
  };

  return (
    <div className="grid2">
      <section className="card" aria-labelledby="mine-h">
        <div className="card__head"><div><h2 id="mine-h">Your phrases</h2><p className="muted">Pinned phrases come first in Talk. Up to 300.</p></div></div>
        <form className="phrase-form" onSubmit={add} noValidate>
          <div className="field">
            <label htmlFor="ph">New phrase</label>
            <input id="ph" className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} aria-invalid={!!err} aria-describedby={err ? 'ph-err' : undefined} placeholder="Can you open the window, please?" />
            {err && <span id="ph-err" className="field__error">{err}</span>}
          </div>
          <div className="row">
            <label className="sr-only" htmlFor="cat">Category</label>
            <select id="cat" className="select" style={{ width: 'auto' }} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c || 'No category'}</option>)}
            </select>
            <button className="btn btn--primary" type="submit"><Icon name="plus" />Add phrase</button>
          </div>
        </form>
        {st.phrases.length === 0
          ? <EmptyState title="Add the things you say every day">“Righto.”, a name, a request for the window: they appear as one-tap phrases in Talk and answer even with no AI.</EmptyState>
          : <ul className="list">
            {st.phrases.map((p) => (
              <li key={p.id}>
                <button className="btn btn--ghost phrase-say" onClick={() => void svc.conversation.speakPhrase(p.text)} aria-label={`Speak “${p.text}”`}><Icon name="speak" /></button>
                <span className="phrase-text">{p.text}{p.category && <span className="tag" style={{ marginLeft: 8 }}>{p.category}</span>}{p.source === 'topicPack' && <span className="tag" style={{ marginLeft: 8 }}>pack</span>}</span>
                <button className="icon-btn" aria-label={p.pinned ? `Unpin “${p.text}”` : `Pin “${p.text}”`} aria-pressed={p.pinned} onClick={() => void svc.phrases.update(svc.speakerUid, { ...p, pinned: !p.pinned })}><Icon name="pin" /></button>
                <button className="icon-btn" aria-label={`Delete “${p.text}”`} onClick={() => void svc.phrases.remove(svc.speakerUid, p.id).then(() => toast('Phrase deleted'))}><Icon name="trash" /></button>
              </li>
            ))}
          </ul>}
      </section>
      <section className="card card--surface" aria-labelledby="learned-h">
        <div><h2 id="learned-h">Learned from you</h2><p className="muted">Lines you say three times or more join your phrases automatically. Kept on this device only.</p></div>
        {learned.length === 0
          ? <EmptyState title="Nothing learned yet">Speak a few conversations; repeated lines show up here.</EmptyState>
          : <ul className="list">{learned.map((p) => (
            <li key={p.id}>
              <button className="btn btn--ghost phrase-say" onClick={() => void svc.conversation.speakPhrase(p.text)} aria-label={`Speak “${p.text}”`}><Icon name="speak" /></button>
              <span className="phrase-text">{p.text}</span>
              <button className="btn btn--secondary" onClick={() => void svc.phrases.add(svc.speakerUid, p.text, '', true).then(() => toast('Pinned to your phrases'))}>Pin it</button>
            </li>
          ))}</ul>}
      </section>
    </div>
  );
}
