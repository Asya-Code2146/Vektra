'use client';

import { useState } from 'react';
import type { CreativeField } from '@/types/studio';
import { FieldSlideIllustration } from './VektraLogo';

interface OnboardingSlide {
  field: CreativeField;
  tag: string;
  bg: string;
  title: string;
  subtitle: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    field: 'graphic',
    tag: 'Grafis',
    bg: '#93C5FD',
    title: 'Poster, logo,\napa aja.',
    subtitle: 'Bentuk dan huruf gampang dirapikan.',
  },
  {
    field: 'illustrator',
    tag: 'Ilustrasi',
    bg: '#C4B5FD',
    title: 'Pelan atau\ntebal, bebas.',
    subtitle: 'Garisnya ikut tekanan tanganmu.',
  },
  {
    field: 'comic',
    tag: 'Komik',
    bg: '#FCD34D',
    title: 'Ceritamu,\npanelmu.',
    subtitle: 'Tinggal susun panel dan balon kata.',
  },
  {
    field: 'architect',
    tag: 'Arsitek',
    bg: '#86EFAC',
    title: 'Bangun\ndari garis.',
    subtitle: 'Ada titik hilang biar perspektifnya pas.',
  },
  {
    field: 'interior',
    tag: 'Interior',
    bg: '#FDBA74',
    title: 'Geser sofa\ntanpa capek.',
    subtitle: 'Susun denah, lalu lihat dalam 3D.',
  },
  {
    field: 'game_asset',
    tag: 'Aset game',
    bg: '#99F6E4',
    title: 'Piksel demi\npiksel.',
    subtitle: 'Bikin karakter dan tekstur gimmu.',
  },
  {
    field: 'fashion',
    tag: 'Fashion',
    bg: '#F9A8D4',
    title: 'Jahitnya\nbelakangan.',
    subtitle: 'Coret bajunya di atas pola badan.',
  },
];

interface OnboardingFlowProps {
  onFinish: () => void;
}

export function OnboardingFlow({ onFinish }: OnboardingFlowProps) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const handleNext = () => {
    if (isLast) {
      onFinish();
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF7F0] text-[#141619]">
      <div
        className="relative flex flex-1 flex-col justify-between px-6 pt-6 pb-16 transition-colors duration-300"
        style={{ backgroundColor: slide.bg }}
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between">
          <span className="text-sm font-extrabold tracking-tight">
            {slide.tag}
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="text-sm font-bold text-[#141619]/80 hover:text-[#141619]"
          >
            Lewati
          </button>
        </div>

        <div
          key={slide.field}
          className="animate-pop-in mx-auto my-auto flex items-center justify-center py-6"
        >
          <FieldSlideIllustration field={slide.field} />
        </div>

        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute right-0 -bottom-px left-0 h-14 w-full"
          aria-hidden="true"
        >
          <path
            d="M0,42 C320,-10 560,96 920,74 C1180,58 1340,18 1440,34 L1440,120 L0,120 Z"
            fill="#FAF7F0"
          />
        </svg>
      </div>

      <div className="bg-[#FAF7F0] px-6 pt-2 pb-8">
        <div className="mx-auto flex w-full max-w-md flex-col justify-between gap-8">
          <div key={slide.field} className="animate-sheet-up space-y-2.5">
            <h1 className="whitespace-pre-line text-4xl leading-[1.08] font-black tracking-tight text-[#141619]">
              {slide.title}
            </h1>
            <p className="text-base font-medium text-[#4B5563]">
              {slide.subtitle}
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.field}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setIndex(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === index
                      ? 'w-6 bg-[#141619]'
                      : 'w-2 bg-[#141619]/20 hover:bg-[#141619]/40'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="rounded-full bg-[#141619] px-7 py-3.5 text-sm font-bold text-[#FAF7F0] transition hover:bg-[#272A30] active:scale-95"
            >
              {isLast ? 'Mulai' : 'Lanjut'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
