'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { StudioWorkspace } from '@/components/StudioWorkspace';
import type { CreativeField } from '@/types/studio';

const VALID_FIELDS: CreativeField[] = [
  'graphic',
  'illustrator',
  'comic',
  'architect',
  'interior',
  'game_asset',
  'fashion',
];

function StudioContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') || undefined;
  const rawField = searchParams.get('field') as CreativeField | null;
  const field =
    rawField && VALID_FIELDS.includes(rawField) ? rawField : 'graphic';
  const title = searchParams.get('title') || 'Karya Vektra Baru';
  const openScan = searchParams.get('scan') === '1';

  return (
    <StudioWorkspace
      initialProjectId={id}
      initialField={field}
      initialTitle={title}
      initialOpenScan={openScan}
    />
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-[#1D4ED8] text-sm font-bold text-white">
          Memuat Vektra Studio...
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
