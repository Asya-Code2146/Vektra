'use client';

import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, Hand, X } from 'lucide-react';

export type HandGestureState = 'idle' | 'draw' | 'pinch_zoom' | 'palm_undo';

export interface HandTrackingFrame {
  nx: number;
  ny: number;
  gesture: HandGestureState;
  pinchScaleDelta: number;
}

interface HandTrackingPanelProps {
  active: boolean;
  onClose: () => void;
  onFrame: (frame: HandTrackingFrame) => void;
}

export function HandTrackingPanel({
  active,
  onClose,
  onFrame,
}: HandTrackingPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [gestureLabel, setGestureLabel] = useState<string>('Menunggu tangan...');

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    let rafId = 0;
    let lastPinchDist = 0;
    let lastUndoAt = 0;

    async function init() {
      try {
        setStatus('loading');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 640, height: 480 },
          audio: false,
        });

        if (cancelled) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
        );

        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
        });

        if (cancelled) return;
        setStatus('ready');

        let lastVideoTime = -1;
        const loop = () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (video && landmarker && video.readyState >= 2) {
            if (video.currentTime !== lastVideoTime) {
              lastVideoTime = video.currentTime;
              const result = landmarker.detectForVideo(video, performance.now());
              const hand = result.landmarks?.[0];

              if (hand && hand.length >= 21) {
                const thumbTip = hand[4];
                const indexTip = hand[8];
                const indexPip = hand[6];
                const middleTip = hand[12];
                const middlePip = hand[10];
                const ringTip = hand[16];
                const ringPip = hand[14];
                const pinkyTip = hand[20];
                const pinkyPip = hand[18];

                const indexUp = indexTip.y < indexPip.y;
                const middleUp = middleTip.y < middlePip.y;
                const ringUp = ringTip.y < ringPip.y;
                const pinkyUp = pinkyTip.y < pinkyPip.y;

                const pinchDist = Math.hypot(
                  thumbTip.x - indexTip.x,
                  thumbTip.y - indexTip.y
                );

                let gesture: HandGestureState = 'idle';
                let pinchDelta = 0;

                if (indexUp && middleUp && ringUp && pinkyUp) {
                  const now = Date.now();
                  if (now - lastUndoAt > 1200) {
                    lastUndoAt = now;
                    gesture = 'palm_undo';
                    setGestureLabel('Telapak Terbuka: Undo / Jeda');
                  } else {
                    setGestureLabel('Telapak Terbuka: Jeda');
                  }
                } else if (pinchDist < 0.055) {
                  gesture = 'pinch_zoom';
                  if (lastPinchDist > 0) {
                    pinchDelta = (pinchDist - lastPinchDist) * 4;
                  }
                  lastPinchDist = pinchDist;
                  setGestureLabel('Cubit Jempol+Telunjuk: Geser / Zoom');
                } else if (indexUp && !middleUp && !ringUp) {
                  gesture = 'draw';
                  lastPinchDist = 0;
                  setGestureLabel('Telunjuk Naik: Menggambar');
                } else {
                  lastPinchDist = 0;
                  setGestureLabel('Tangan Terdeteksi (Siaga)');
                }

                onFrame({
                  nx: 1 - indexTip.x,
                  ny: indexTip.y,
                  gesture,
                  pinchScaleDelta: pinchDelta,
                });
              } else {
                setGestureLabel('Arahkan tangan ke kamera');
                onFrame({ nx: 0.5, ny: 0.5, gesture: 'idle', pinchScaleDelta: 0 });
              }
            }
          }
          rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Kamera atau MediaPipe Hands gagal diinisialisasi.'
          );
        }
      }
    }

    init();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      landmarker?.close();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [active, onFrame]);

  if (!active) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-64 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/95 shadow-2xl backdrop-blur">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
          <Hand className="h-3.5 w-3.5" />
          <span>Hand Tracking On-Cam</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Matikan Hand Tracking"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative aspect-video bg-slate-900">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full -scale-x-100 object-cover"
        />
        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-950/80 text-[11px] text-slate-300">
            <Camera className="h-4 w-4 animate-pulse text-sky-400" />
            <span>Memuat MediaPipe Hands...</span>
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-2 text-center text-[11px] text-rose-300">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="space-y-1 p-2.5 text-[11px]">
        <div className="font-medium text-emerald-300">{gestureLabel}</div>
        <div className="text-slate-400">
          Telunjuk: Gambar • Cubit: Geser • Telapak: Undo
        </div>
      </div>
    </div>
  );
}
