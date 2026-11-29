/**
 * Webcam head pointer (docs/PRODUCT-DEPTH.md #9) for people who can no longer use their hands and have no eye
 * tracker. MediaPipe Face Landmarker runs in this browser (WASM, self-hosted runtime); the camera image never
 * leaves the device and is never stored. Head movement moves an on-screen pointer; dwell (useDwell) chooses.
 *
 * Mapping: nose-tip offset from the face centre (so leaning in or out does not move the pointer), relative to a
 * neutral pose captured on start / Recenter, times a gain, smoothed with an exponential filter and a small dead zone.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const RUNTIME = '/app/mediapipe/';
const GAIN = 3.2;      // full screen width ≈ a small head turn
const SMOOTH = 0.25;   // EMA factor per frame
const DEAD = 0.004;    // ignore tremor below this offset

export type HeadPointerStatus = 'off' | 'starting' | 'on' | 'no-camera' | 'error';

interface Pt { x: number; y: number }

export function useHeadPointer(enabled: boolean) {
  const [status, setStatus] = useState<HeadPointerStatus>('off');
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const neutral = useRef<Pt | null>(null);
  const last = useRef<Pt | null>(null);

  const recenter = useCallback(() => { neutral.current = last.current; }, []);

  useEffect(() => {
    if (!enabled) { setStatus('off'); return; }
    let stopped = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let landmarker: { detectForVideo(v: HTMLVideoElement, t: number): { faceLandmarks: Array<Array<{ x: number; y: number }>> }; close(): void } | null = null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    let pos: Pt = { x: innerWidth / 2, y: innerHeight / 2 };
    let hovered: Element | null = null;

    const cursor = document.createElement('div');
    cursor.className = 'head-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cursor);
    cursorRef.current = cursor;

    const hover = (el: Element | null) => {
      if (el === hovered) return;
      const init = { bubbles: true, pointerType: 'mouse' as const };
      hovered?.dispatchEvent(new PointerEvent('pointerout', { ...init, relatedTarget: el }));
      el?.dispatchEvent(new PointerEvent('pointerover', { ...init, relatedTarget: hovered }));
      hovered = el;
    };

    (async () => {
      setStatus('starting');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
      } catch {
        if (!stopped) setStatus('no-camera');
        return;
      }
      try {
        const { FaceLandmarker } = await import('@mediapipe/tasks-vision');
        landmarker = await FaceLandmarker.createFromOptions(
          { wasmLoaderPath: `${RUNTIME}vision_wasm_internal.js`, wasmBinaryPath: `${RUNTIME}vision_wasm_internal.wasm` },
          { baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numFaces: 1 },
        );
        video.srcObject = stream;
        await video.play();
      } catch (e) {
        console.warn('[head pointer]', e);
        if (!stopped) setStatus('error');
        return;
      }
      if (stopped) return;
      setStatus('on');
      let lastT = -1;
      const tick = () => {
        if (stopped || !landmarker) return;
        const t = performance.now();
        if (video.readyState >= 2 && t !== lastT) {
          lastT = t;
          const face = landmarker.detectForVideo(video, t).faceLandmarks[0];
          if (face) {
            const nose = face[1]!, left = face[234]!, right = face[454]!, top = face[10]!, chin = face[152]!;
            const w = Math.max(0.05, Math.abs(right.x - left.x));
            const h = Math.max(0.05, Math.abs(chin.y - top.y));
            const p = { x: (nose.x - (left.x + right.x) / 2) / w, y: (nose.y - (top.y + chin.y) / 2) / h };
            last.current = p;
            neutral.current ??= p;
            let dx = p.x - neutral.current.x;
            let dy = p.y - neutral.current.y;
            if (Math.abs(dx) < DEAD) dx = 0;
            if (Math.abs(dy) < DEAD) dy = 0;
            // Camera image is mirrored relative to the user: turning right moves nose.x left in the image.
            const target = { x: innerWidth / 2 - dx * GAIN * innerWidth, y: innerHeight / 2 + dy * GAIN * innerHeight };
            pos = {
              x: Math.min(innerWidth - 2, Math.max(2, pos.x + (target.x - pos.x) * SMOOTH)),
              y: Math.min(innerHeight - 2, Math.max(2, pos.y + (target.y - pos.y) * SMOOTH)),
            };
            cursor.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
            hover(document.elementFromPoint(pos.x, pos.y));
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      hover(null);
      stream?.getTracks().forEach((tr) => tr.stop());
      landmarker?.close();
      cursor.remove();
      neutral.current = null;
    };
  }, [enabled]);

  return { status, recenter };
}
