import { describe, expect, it } from 'vitest';
import { HybridInferenceOrchestrator, PhraseService, type Phrase, type PhraseRepository } from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeNetwork, FakeTelemetry, SeqIds, profile } from './fakes.js';

class MemoryPhraseRepo implements PhraseRepository {
  rows = new Map<string, Phrase>();
  packs: Array<{ title: string; context: string; phrases: string[] }> = [];
  async list() { return [...this.rows.values()]; }
  async upsert(_uid: string, p: Phrase) { this.rows.set(p.id, p); }
  async remove(_uid: string, id: string) { this.rows.delete(id); }
  subscribe(_uid: string, cb: (p: Phrase[]) => void) { cb([...this.rows.values()]); return () => undefined; }
  async addTopicPack(_uid: string, pack: { title: string; context: string; phrases: string[] }) { this.packs.push(pack); }
}

function setup() {
  const repo = new MemoryPhraseRepo();
  const inference = new FakeInference();
  const orchestrator = new HybridInferenceOrchestrator({
    inference, config: new FakeConfig(), network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock: new FakeClock(),
  });
  return { repo, inference, svc: new PhraseService(repo, new SeqIds(), orchestrator, () => 'v2') };
}

describe('PhraseService (BE-17 + BE-20)', () => {
  it('adds validated phrases with client ids, updates and removes them', async () => {
    const { repo, svc } = setup();
    const p = await svc.add('u1', '  Righto.  ', 'social', true);
    expect(p).toMatchObject({ text: 'Righto.', category: 'social', pinned: true, source: 'manual' });
    await svc.update('u1', { ...p, text: 'Righto!' });
    expect(repo.rows.get(p.id)!.text).toBe('Righto!');
    let seen: Phrase[] = [];
    svc.subscribe('u1', (list) => { seen = list; })();
    expect(seen).toHaveLength(1);
    await svc.remove('u1', p.id);
    expect(repo.rows.size).toBe(0);
  });

  it('rejects empty or over-long text and enforces the 300-phrase cap', async () => {
    const { repo, svc } = setup();
    await expect(svc.add('u1', '   ')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(svc.add('u1', 'x'.repeat(121))).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    for (let i = 0; i < 300; i++) repo.rows.set(`p${i}`, { id: `p${i}`, text: `t${i}`, category: '', pinned: false, source: 'manual' });
    await expect(svc.add('u1', 'one more')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('builds a topic pack in the cloud, validates it and saves it for offline use', async () => {
    const { repo, inference, svc } = setup();
    inference.cloud = async () => ({ text: JSON.stringify(['When is the scan?', 'x'.repeat(500), 42, 'Is it serious?']), source: 'cloud' });
    const list = await svc.buildTopicPack('u1', 'Cardiology', 'Heart check next Tuesday', profile(), 'cg1', 4);
    expect(list).toEqual(['When is the scan?', 'Is it serious?']);
    expect(inference.callsTo('device')).toBe(0); // caregiver tasks are cloud-only
    expect(repo.packs[0]).toMatchObject({ title: 'Cardiology', phrases: list });
    expect([...repo.rows.values()].every((p) => p.source === 'topicPack' && p.category === 'Cardiology')).toBe(true);
  });

  it('fails with a retryable INVALID_OUTPUT when the model returns nothing usable', async () => {
    const { inference, svc } = setup();
    inference.cloud = async () => ({ text: '[]', source: 'cloud' });
    await expect(svc.buildTopicPack('u1', 'X', 'ctx', profile(), 'cg1')).rejects.toMatchObject({ code: 'INVALID_OUTPUT' });
  });
});
