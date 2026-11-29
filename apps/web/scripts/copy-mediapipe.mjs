// Self-hosts the MediaPipe vision WASM runtime (SIMD build) so the head pointer needs no third-party script host.
// Runs before every build; output is git-ignored.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('@mediapipe/tasks-vision')); // resolves to the package's main bundle
const out = new URL('../public/app/mediapipe/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(join(pkgDir, 'wasm', f), new URL(f, out));
}
console.log('mediapipe wasm copied to public/app/mediapipe');
