import { HvacVisualKey } from '../types/learning';

export function HvacVisualCard({
  visualKey,
  label,
  compact = false,
}: {
  visualKey: HvacVisualKey;
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`w-full aspect-[4/3] rounded-xl bg-slate-100 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden ${
        compact ? 'p-2' : 'p-3'
      }`}
      aria-label={label ?? visualKey}
    >
      {visualKey === 'compressor' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <rect x="44" y="10" width="32" height="14" rx="4" fill="#0284C7" />
          <rect x="34" y="22" width="52" height="48" rx="12" fill="#0B172A" stroke="#2DD4BF" strokeWidth="2.5" />
          <circle cx="60" cy="46" r="14" fill="none" stroke="#38BDF8" strokeWidth="2.5" />
          <path d="M60 36 C66 36 69 41 66 47 C63 52 54 51 53 45" fill="none" stroke="#2DD4BF" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M22 36 H34 M86 54 H98" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          <rect x="28" y="70" width="64" height="8" rx="3" fill="#475569" />
        </svg>
      )}

      {visualKey === 'condenser' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <rect x="20" y="14" width="80" height="62" rx="6" fill="#0B172A" stroke="#0284C7" strokeWidth="2.5" />
          {[28, 36, 44, 52, 60].map((y) => (
            <line key={y} x1="28" y1={y} x2="92" y2={y} stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
          ))}
          <path d="M92 28 C98 28 98 36 92 36 M28 36 C22 36 22 44 28 44 M92 44 C98 44 98 52 92 52 M28 52 C22 52 22 60 28 60" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
          <circle cx="60" cy="45" r="15" fill="#0F1C2E" fillOpacity="0.88" stroke="#2DD4BF" strokeWidth="2" />
          <path d="M60 34 L63 45 L60 56 M49 45 L60 42 L71 45" stroke="#2DD4BF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {visualKey === 'evaporator' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <path d="M24 72 L56 16 L64 16 L96 72 Z" fill="#0B172A" stroke="#2DD4BF" strokeWidth="2.5" strokeLinejoin="round" />
          {[30, 38, 46, 54, 62].map((y, idx) => (
            <line
              key={y}
              x1={48 - idx * 4}
              y1={y}
              x2={72 + idx * 4}
              y2={y}
              stroke="#38BDF8"
              strokeWidth="2.2"
            />
          ))}
          <path d="M40 78 L48 68 M60 78 L60 66 M80 78 L72 68" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {visualKey === 'brazing' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <path d="M18 64 H72" stroke="#D97706" strokeWidth="7" strokeLinecap="round" />
          <path d="M72 64 H102" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
          <circle cx="72" cy="64" r="7" fill="#38BDF8" fillOpacity="0.35" stroke="#38BDF8" strokeWidth="2" />
          <path d="M36 22 L62 46" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
          <path d="M62 46 L70 57 L66 43 Z" fill="#F59E0B" />
          <path d="M64 48 L72 61 L69 49 Z" fill="#38BDF8" />
        </svg>
      )}

      {visualKey === 'piping_3d' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <rect x="14" y="12" width="92" height="66" rx="8" fill="#0B172A" stroke="#0284C7" strokeWidth="2" />
          <path d="M26 62 H54 V32 H84" fill="none" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 62 H54 V32 H84" fill="none" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="20" y="54" width="6" height="16" rx="2" fill="#2DD4BF" />
          <rect x="84" y="24" width="6" height="16" rx="2" fill="#2DD4BF" />
          <text x="86" y="66" fill="#38BDF8" fontSize="11" fontWeight="700" fontFamily="monospace">
            3D
          </text>
        </svg>
      )}

      {visualKey === 'electrical_box' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <rect x="26" y="12" width="68" height="66" rx="6" fill="#0B172A" stroke="#38BDF8" strokeWidth="2.5" />
          <line x1="34" y1="32" x2="86" y2="32" stroke="#94A3B8" strokeWidth="3" />
          <rect x="38" y="22" width="12" height="20" rx="2" fill="#0284C7" />
          <rect x="54" y="22" width="12" height="20" rx="2" fill="#0D9488" />
          <rect x="70" y="22" width="12" height="20" rx="2" fill="#0284C7" />
          <rect x="38" y="52" width="44" height="12" rx="2" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M44 58 H76" stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 3" />
        </svg>
      )}

      {visualKey === 'manifold_gauge' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <circle cx="40" cy="36" r="18" fill="#0B172A" stroke="#38BDF8" strokeWidth="3" />
          <circle cx="80" cy="36" r="18" fill="#0B172A" stroke="#F59E0B" strokeWidth="3" />
          <line x1="40" y1="36" x2="49" y2="26" stroke="#2DD4BF" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="80" y1="36" x2="90" y2="30" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="34" y="56" width="52" height="10" rx="4" fill="#475569" />
          <path d="M40 66 V78 M60 66 V80 M80 66 V78" stroke="#2DD4BF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}

      {visualKey === 'torque_wrench' && (
        <svg viewBox="0 0 120 90" className="w-full h-full max-w-[110px]" aria-hidden="true">
          <circle cx="28" cy="45" r="12" fill="#0B172A" stroke="#2DD4BF" strokeWidth="3" />
          <circle cx="28" cy="45" r="5" fill="#38BDF8" />
          <rect x="38" y="40" width="48" height="10" rx="3" fill="#64748B" />
          <rect x="82" y="37" width="24" height="16" rx="5" fill="#0B172A" stroke="#F59E0B" strokeWidth="2.5" />
          <line x1="56" y1="42" x2="56" y2="48" stroke="#F8FAFC" strokeWidth="2" />
          <line x1="64" y1="42" x2="64" y2="48" stroke="#F8FAFC" strokeWidth="2" />
        </svg>
      )}
    </div>
  );
}
