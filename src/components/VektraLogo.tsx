import { useId } from 'react';
import type { CreativeField } from '@/types/studio';

export function VektraLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `vektraBg-${uid}`;
  const vGradId = `vektraV-${uid}`;
  const arrowGradId = `vektraArr-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="65%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </radialGradient>
        <linearGradient id={vGradId} x1="14" y1="16" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id={arrowGradId} x1="32" y1="12" x2="52" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>

      <circle
        cx="32"
        cy="32"
        r="29"
        fill={`url(#${bgId})`}
        stroke="#38BDF8"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <path
        d="M15 20L29.5 48.5H35.5L47.5 22L52 24.5L49 14L39 18L43 20.5L32.5 41.5L21 20H15Z"
        fill={`url(#${vGradId})`}
      />
      <path
        d="M27.5 34L35.5 20.5L38 22L30 35.5Z"
        fill="#38BDF8"
        fillOpacity="0.9"
      />
      <path
        d="M41.5 43.5L46.5 32.5L49 34L44 45Z"
        fill={`url(#${arrowGradId})`}
      />
      <polygon points="48.5,27 43.5,32.5 50.5,34.5" fill="#A855F7" />
    </svg>
  );
}

export function ArtistMascot({ className = 'h-32 w-40' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M84 16C84 10 91 6 95 6"
        stroke="#141619"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <ellipse
        cx="86"
        cy="34"
        rx="44"
        ry="18"
        fill="#E11D48"
        stroke="#141619"
        strokeWidth="3.5"
      />
      <path
        d="M54 27C62 21 76 20 84 23"
        stroke="#FDA4AF"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <rect
        x="146"
        y="28"
        width="15"
        height="72"
        rx="3"
        transform="rotate(16 146 28)"
        fill="#FCD34D"
        stroke="#141619"
        strokeWidth="3.5"
      />
      <rect
        x="149"
        y="18"
        width="15"
        height="12"
        rx="3"
        transform="rotate(16 149 18)"
        fill="#F9A8D4"
        stroke="#141619"
        strokeWidth="3.5"
      />
      <circle
        cx="86"
        cy="72"
        r="34"
        fill="#F1C29B"
        stroke="#141619"
        strokeWidth="3.5"
      />
      <circle cx="50" cy="73" r="6.5" fill="#F1C29B" stroke="#141619" strokeWidth="3" />
      <circle cx="122" cy="73" r="6.5" fill="#F1C29B" stroke="#141619" strokeWidth="3" />
      <circle cx="72" cy="67" r="6.5" fill="#FFFFFF" stroke="#141619" strokeWidth="2.5" />
      <circle cx="73" cy="67" r="3" fill="#141619" />
      <circle cx="100" cy="67" r="6.5" fill="#FFFFFF" stroke="#141619" strokeWidth="2.5" />
      <circle cx="99" cy="67" r="3" fill="#141619" />
      <ellipse cx="86" cy="79" rx="8" ry="6" fill="#E59872" stroke="#141619" strokeWidth="2.5" />
      <path
        d="M66 90C74 84 82 87 86 90C90 87 98 84 106 90C100 97 92 96 86 93C80 96 72 97 66 90Z"
        fill="#3B2314"
        stroke="#141619"
        strokeWidth="2.5"
      />
      <path
        d="M46 146C48 118 66 106 86 106C106 106 124 118 126 146Z"
        fill="#3B82F6"
        stroke="#141619"
        strokeWidth="3.5"
      />
      <path d="M74 108L86 126L98 108Z" fill="#FFFFFF" stroke="#141619" strokeWidth="2.5" />
      <circle cx="144" cy="108" r="10.5" fill="#F1C29B" stroke="#141619" strokeWidth="3" />
    </svg>
  );
}

export function FieldSlideIllustration({ field }: { field: CreativeField }) {
  switch (field) {
    case 'graphic':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <rect x="44" y="18" width="132" height="164" rx="12" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" />
          <circle cx="92" cy="72" r="26" fill="#FCD34D" stroke="#141619" strokeWidth="4" />
          <polygon points="132,76 164,126 100,126" fill="#FB7185" stroke="#141619" strokeWidth="4" strokeLinejoin="round" />
          <line x1="66" y1="146" x2="154" y2="146" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="66" y1="160" x2="124" y2="160" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'illustrator':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <path
            d="M112 26C158 26 186 58 186 92C186 122 156 128 140 134C126 140 136 174 102 174C60 174 34 138 34 98C34 52 68 26 112 26Z"
            fill="#FAF7F0"
            stroke="#141619"
            strokeWidth="4.5"
          />
          <circle cx="76" cy="70" r="12" fill="#FB7185" stroke="#141619" strokeWidth="3.5" />
          <circle cx="110" cy="54" r="12" fill="#FCD34D" stroke="#141619" strokeWidth="3.5" />
          <circle cx="144" cy="70" r="12" fill="#6EE7B7" stroke="#141619" strokeWidth="3.5" />
          <path d="M52 142C66 102 88 106 98 130C108 152 126 142 136 120" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'comic':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <rect x="28" y="22" width="76" height="72" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" />
          <circle cx="66" cy="48" r="14" stroke="#141619" strokeWidth="4" />
          <path d="M46 92C48 74 84 74 86 92" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <rect x="116" y="22" width="76" height="72" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" />
          <path d="M132 38H176V68H154L142 80V68H132V38Z" stroke="#141619" strokeWidth="4" strokeLinejoin="round" />
          <rect x="28" y="106" width="164" height="72" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" />
          <polyline points="46,160 82,126 108,150 138,120 174,158" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'architect':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <line x1="22" y1="36" x2="110" y2="56" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="198" y1="36" x2="110" y2="56" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <polygon points="50,86 110,56 170,86 170,164 50,164" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" strokeLinejoin="round" />
          <line x1="110" y1="56" x2="110" y2="164" stroke="#141619" strokeWidth="4" />
          <line x1="66" y1="100" x2="94" y2="100" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="66" y1="122" x2="94" y2="122" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="126" y1="100" x2="154" y2="100" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="126" y1="122" x2="154" y2="122" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="26" y1="164" x2="194" y2="164" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'interior':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <rect x="34" y="28" width="44" height="34" stroke="#141619" strokeWidth="4" />
          <polygon points="164,30 184,30 190,62 158,62" stroke="#141619" strokeWidth="4" strokeLinejoin="round" />
          <line x1="174" y1="62" x2="174" y2="158" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <rect x="54" y="72" width="100" height="44" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" />
          <path d="M40 104H64V124H144V104H168V154H40V104Z" fill="#FAF7F0" stroke="#141619" strokeWidth="4.5" strokeLinejoin="round" />
          <line x1="52" y1="154" x2="52" y2="172" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="156" y1="154" x2="156" y2="172" stroke="#141619" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'game_asset':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <rect x="38" y="34" width="18" height="18" stroke="#141619" strokeWidth="4" />
          <rect x="56" y="16" width="18" height="18" stroke="#141619" strokeWidth="4" />
          <rect x="164" y="30" width="18" height="18" stroke="#141619" strokeWidth="4" />
          <path
            d="M58 72H162C184 72 194 102 194 134C194 162 174 172 158 158L144 144H76L62 158C46 172 26 162 26 134C26 102 36 72 58 72Z"
            fill="#FAF7F0"
            stroke="#141619"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <line x1="68" y1="96" x2="68" y2="124" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <line x1="54" y1="110" x2="82" y2="110" stroke="#141619" strokeWidth="4" strokeLinecap="round" />
          <circle cx="144" cy="100" r="8" fill="#FB7185" stroke="#141619" strokeWidth="3.5" />
          <circle cx="162" cy="116" r="8" fill="#FCD34D" stroke="#141619" strokeWidth="3.5" />
        </svg>
      );
    case 'fashion':
      return (
        <svg viewBox="0 0 220 200" className="h-44 w-44" fill="none">
          <path
            d="M84 32C94 48 126 48 136 32L172 52L156 84L138 76L134 104L164 172H56L86 104L82 76L64 84L48 52L84 32Z"
            fill="#FAF7F0"
            stroke="#141619"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <line x1="86" y1="104" x2="134" y2="104" stroke="#141619" strokeWidth="4" />
          <line x1="94" y1="120" x2="84" y2="156" stroke="#141619" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="126" y1="120" x2="136" y2="156" stroke="#141619" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
  }
}
