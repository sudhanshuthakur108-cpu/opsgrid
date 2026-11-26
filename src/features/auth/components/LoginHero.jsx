import { memo, useMemo, useState } from 'react';
import { BarChart3, Lock, Sparkles, Zap } from 'lucide-react';
import { createRandom } from '../../../utils/random';
import { AuthBrand } from './AuthBrand';

/**
 * Optional photographic hero. Set to an image URL (e.g. '/auth-hero.jpg' in
 * /public) to use a photo; if it is missing or fails to load, the built-in
 * SVG scene is shown instead. The SVG has no external dependencies.
 */
export const HERO_PHOTO_URL = null;

const FEATURES = [
  { icon: BarChart3, label: 'Real-time Monitoring', tone: 'blue' },
  { icon: Sparkles, label: 'Predictive Insights', tone: 'green' },
  { icon: Zap, label: 'Optimized Operations', tone: 'violet' },
  { icon: Lock, label: 'Secure & Reliable', tone: 'amber' },
];

/** Deterministic skyline layer (same city every render). */
function buildSkyline(seed, { minH, maxH, minW, maxW, base, gap }) {
  const rand = createRandom(seed);
  const out = [];
  let x = -30;
  while (x < 830) {
    const w = rand.int(minW, maxW);
    const h = rand.int(minH, maxH);
    out.push({ x, w, h, y: base - h, tower: h > maxH * 0.82, pattern: rand.chance(0.5) ? 'a' : 'b', shade: rand.float(0.75, 1) });
    x += w + rand.int(0, gap);
  }
  return out;
}

function Van() {
  return (
    <g id="og-van">
      {/* Body */}
      <path
        d="M8 170 L8 40 Q8 22 26 22 L268 22 Q284 22 294 32 L340 92 Q346 100 358 102 L398 112 Q414 116 416 132 L418 168 Q418 176 410 176 L16 176 Q8 176 8 170 Z"
        fill="url(#og-van-body)"
      />
      <path
        d="M8 170 L8 40 Q8 22 26 22 L268 22 Q284 22 294 32 L340 92 Q346 100 358 102 L398 112 Q414 116 416 132 L418 168 Q418 176 410 176 L16 176 Q8 176 8 170 Z"
        fill="url(#og-van-light)"
      />
      {/* Rim light from the city */}
      <path d="M8 44 Q8 22 26 22 L268 22 Q284 22 294 32 L340 92" fill="none" stroke="#9cc3ff" strokeWidth="1.6" opacity="0.75" />
      {/* Glass */}
      <path d="M276 34 L288 34 Q295 34 299 40 L333 88 L276 88 Z" fill="url(#og-glass)" stroke="#1e3a6a" strokeWidth="1" />
      <path d="M281 40 L292 40 L316 74" stroke="#bcd6ff" strokeWidth="1.2" opacity="0.35" fill="none" />
      {/* Panel lines */}
      <path d="M150 30 L150 170 M264 26 L264 170 M24 30 L24 170" stroke="#1b2740" strokeWidth="1.2" opacity="0.45" />
      <rect x="240" y="96" width="14" height="4" rx="2" fill="#1b2740" opacity="0.6" />
      <rect x="132" y="96" width="12" height="4" rx="2" fill="#1b2740" opacity="0.6" />
      {/* Accent stripe */}
      <rect x="8" y="122" width="410" height="6" fill="#2f6fe8" />
      <rect x="8" y="130" width="410" height="1.5" fill="#38bdf8" opacity="0.8" />
      {/* Livery */}
      <g transform="translate(44 58)">
        <rect width="12" height="12" rx="2.5" fill="#2563eb" />
        <rect x="15" width="12" height="12" rx="2.5" fill="#2563eb" opacity="0.5" />
        <rect y="15" width="12" height="12" rx="2.5" fill="#2563eb" opacity="0.5" />
        <rect x="15" y="15" width="12" height="12" rx="2.5" fill="#2563eb" />
        <text x="38" y="20" fontFamily="Inter, system-ui, sans-serif" fontSize="22" fontWeight="800" letterSpacing="3" fill="#0f1b33">
          OPSGRID
        </text>
        <text x="39" y="34" fontFamily="Inter, system-ui, sans-serif" fontSize="8.5" fontWeight="600" letterSpacing="2.4" fill="#33415c">
          LOGISTICS OPERATIONS
        </text>
      </g>
      {/* Mirror, lights */}
      <path d="M326 70 L338 66 L341 80 L330 82 Z" fill="#1b2740" />
      <rect x="6" y="56" width="6" height="44" rx="2" fill="#ef4444" />
      <path d="M398 117 L413 121 L412 131 L397 127 Z" fill="#e0f2fe" />
      <path d="M392 158 L418 158 L418 170 Q418 176 410 176 L392 176 Z" fill="#111a2c" />
      {/* Wheels */}
      {[92, 342].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="176" r="35" fill="#070b14" />
          <circle cx={cx} cy="180" r="28" fill="#0b0f17" stroke="#1e293b" strokeWidth="3" />
          <circle cx={cx} cy="180" r="16" fill="url(#og-rim)" />
          {[0, 72, 144, 216, 288].map((a) => (
            <line key={a} x1={cx} y1="180" x2={cx + 14 * Math.cos((a * Math.PI) / 180)} y2={180 + 14 * Math.sin((a * Math.PI) / 180)} stroke="#334155" strokeWidth="2.4" />
          ))}
          <circle cx={cx} cy="180" r="4.5" fill="#1e293b" />
        </g>
      ))}
    </g>
  );
}

const HeroScene = memo(function HeroScene() {
  const far = useMemo(() => buildSkyline(7, { minH: 120, maxH: 330, minW: 28, maxW: 62, base: 640, gap: 6 }), []);
  const mid = useMemo(() => buildSkyline(19, { minH: 180, maxH: 560, minW: 40, maxW: 86, base: 650, gap: 26 }), []);
  const lamps = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: 20 + i * 58, y: 646 + (i % 2) * 3 })), []);

  return (
    <svg className="auth-hero__scene" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="og-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1d48" />
          <stop offset="0.5" stopColor="#081633" />
          <stop offset="1" stopColor="#050a16" />
        </linearGradient>
        <radialGradient id="og-glow" cx="0.62" cy="0.62" r="0.55">
          <stop offset="0" stopColor="#2563eb" stopOpacity="0.45" />
          <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="og-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1733" />
          <stop offset="1" stopColor="#03060d" />
        </linearGradient>
        <pattern id="og-win-a" width="11" height="15" patternUnits="userSpaceOnUse">
          <rect x="2" y="3" width="5" height="7" fill="#7fa8ff" opacity="0.55" />
        </pattern>
        <pattern id="og-win-b" width="9" height="12" patternUnits="userSpaceOnUse">
          <rect x="2" y="2" width="4" height="5" fill="#5b8cff" opacity="0.35" />
          <rect x="2" y="2" width="4" height="5" fill="#bfdbfe" opacity="0.15" />
        </pattern>
        <pattern id="og-win-far" width="8" height="11" patternUnits="userSpaceOnUse">
          <rect x="2" y="2" width="3" height="4" fill="#6d9bff" opacity="0.28" />
        </pattern>
        <linearGradient id="og-van-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6ecf7" />
          <stop offset="0.55" stopColor="#aab7cf" />
          <stop offset="1" stopColor="#56657f" />
        </linearGradient>
        <linearGradient id="og-van-light" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1d4ed8" stopOpacity="0.38" />
          <stop offset="0.5" stopColor="#1d4ed8" stopOpacity="0.05" />
          <stop offset="1" stopColor="#0f172a" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id="og-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e3a6a" />
          <stop offset="1" stopColor="#070d1c" />
        </linearGradient>
        <radialGradient id="og-rim" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#cbd5e1" />
          <stop offset="1" stopColor="#475569" />
        </radialGradient>
        <radialGradient id="og-beam" cx="0" cy="0.5" r="1">
          <stop offset="0" stopColor="#e0f2fe" stopOpacity="0.75" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="og-streak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b82f6" stopOpacity="0" />
          <stop offset="0.45" stopColor="#3b82f6" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#22d3ee" stopOpacity="0.9" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="og-reflect-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="og-reflect-mask">
          <rect x="0" y="200" width="460" height="200" fill="url(#og-reflect-fade)" />
        </mask>
        <filter id="og-blur" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="og-blur-sm" x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      <rect width="800" height="1000" fill="url(#og-sky)" />
      <rect width="800" height="1000" fill="url(#og-glow)" />

      {/* Far skyline */}
      <g opacity="0.75">
        {far.map((b, i) => (
          <g key={`f${i}`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#0d1f45" opacity={b.shade} />
            <rect x={b.x} y={b.y + 8} width={b.w} height={b.h - 8} fill="url(#og-win-far)" />
          </g>
        ))}
      </g>

      {/* Mid skyline */}
      {mid.map((b, i) => (
        <g key={`m${i}`}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#0a1836" />
          <rect x={b.x + 3} y={b.y + 10} width={b.w - 6} height={b.h - 10} fill={`url(#og-win-${b.pattern})`} opacity={b.shade} />
          {b.tower && (
            <>
              <line x1={b.x + b.w} y1={b.y} x2={b.x + b.w} y2={b.y + b.h} stroke="#38bdf8" strokeWidth="2" opacity="0.6" />
              <line x1={b.x + b.w / 2} y1={b.y} x2={b.x + b.w / 2} y2={b.y - 26} stroke="#334155" strokeWidth="2" />
              <circle cx={b.x + b.w / 2} cy={b.y - 27} r="2.4" fill="#ef4444" />
            </>
          )}
        </g>
      ))}

      {/* Ground */}
      <rect y="640" width="800" height="360" fill="url(#og-ground)" />
      <rect y="638" width="800" height="3" fill="#3b82f6" opacity="0.35" filter="url(#og-blur-sm)" />
      {lamps.map((l) => (
        <circle key={l.x} cx={l.x} cy={l.y} r="2" fill="#93c5fd" opacity="0.7" />
      ))}
      {/* Lane markings converging on the horizon */}
      <g stroke="#1e3a8a" strokeWidth="2" opacity="0.5">
        <line x1="520" y1="642" x2="-80" y2="1000" />
        <line x1="520" y1="642" x2="980" y2="1000" />
        <line x1="520" y1="642" x2="430" y2="1000" strokeDasharray="22 26" />
      </g>

      {/* Light trails */}
      <path d="M-40 930 C 220 860, 480 800, 840 742" stroke="url(#og-streak)" strokeWidth="10" fill="none" filter="url(#og-blur)" opacity="0.8" />
      <path d="M-40 930 C 220 860, 480 800, 840 742" stroke="url(#og-streak)" strokeWidth="2.5" fill="none" />
      <path d="M-40 975 C 260 905, 520 860, 840 820" stroke="url(#og-streak)" strokeWidth="1.5" fill="none" opacity="0.6" />

      {/* Van with headlight beam, shadow and wet-road reflection */}
      <g transform="translate(150 560) scale(1.05)">
        <ellipse cx="560" cy="128" rx="160" ry="26" fill="url(#og-beam)" filter="url(#og-blur)" />
        <ellipse cx="212" cy="214" rx="238" ry="16" fill="#000" opacity="0.6" filter="url(#og-blur)" />
        <Van />
        <g mask="url(#og-reflect-mask)" opacity="0.35">
          <use href="#og-van" transform="translate(0 428) scale(1 -1)" />
        </g>
      </g>
    </svg>
  );
});

function HeroVisual() {
  const [photoFailed, setPhotoFailed] = useState(false);
  if (HERO_PHOTO_URL && !photoFailed) {
    return <img className="auth-hero__scene auth-hero__photo" src={HERO_PHOTO_URL} alt="" onError={() => setPhotoFailed(true)} />;
  }
  return <HeroScene />;
}

export function LoginHero() {
  return (
    <aside className="auth-hero" aria-label="About OPSGRID">
      <HeroVisual />
      <div className="auth-hero__shade" aria-hidden="true" />
      <div className="auth-hero__content">
        <AuthBrand />
        <div className="auth-hero__copy">
          <h2 className="auth-hero__title">
            Logistics Operations.
            <br />
            One Command Center.
          </h2>
          <p className="auth-hero__lead">
            Real-time visibility. Smarter decisions.
            <br />
            Complete control over every shipment.
          </p>
        </div>
        <ul className="auth-hero__features">
          {FEATURES.map(({ icon: Icon, label, tone }) => (
            <li key={label}>
              <span className={`auth-hero__feature-icon auth-hero__feature-icon--${tone}`} aria-hidden="true">
                <Icon size={20} />
              </span>
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
