/**
 * Architecture fitness functions (cheap, fast, enforced in CI):
 *  1. Clean-architecture boundary: core never imports Firebase, platform code or browser globals.
 *  2. Privacy (ADR-2): no port can persist utterances/transcripts remotely.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CORE = fileURLToPath(new URL('../src/', import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('architecture boundaries', () => {
  const sources = files(CORE).map((p) => ({ p, src: readFileSync(p, 'utf8') }));

  it('core has no runtime dependencies on firebase or platform packages', () => {
    for (const { p, src } of sources) {
      expect(src, p).not.toMatch(/from ['"](firebase|@firebase|@speakup\/platform-web)/);
    }
  });

  it('core does not touch browser globals (window/document/navigator/localStorage)', () => {
    for (const { p, src } of sources) {
      const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(code, p).not.toMatch(/\b(window|document|navigator|localStorage|sessionStorage)\./);
    }
  });

  it('PRIVACY: no remote repository port accepts utterances or transcripts', () => {
    const ports = readFileSync(join(CORE, 'ports', 'index.ts'), 'utf8');
    const repoInterfaces = ports.match(/export interface \w+Repository \{[\s\S]*?\n\}/g) ?? [];
    expect(repoInterfaces.length).toBeGreaterThan(3);
    for (const r of repoInterfaces) expect(r).not.toMatch(/Utterance|transcript|partnerTurn/i);
  });
});
