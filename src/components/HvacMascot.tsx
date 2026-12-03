import { useState } from 'react';
import { HardHat } from 'lucide-react';

export const HVAC_MASCOT_IMAGE = '/src/assets/images/hvac_mascot_3d_1796186369133.jpg';
export const ENGINEER_AVATAR_IMAGE = '/src/assets/images/engineer_user_avatar_1796186370468.jpg';
export const AI_COACH_ROBOT_IMAGE = '/src/assets/images/ai_coach_robot_3d_1796186370031.jpg';
export const HVAC_ROOFTOP_HERO_IMAGE = '/src/assets/images/hvac_hero_rooftop_1796186371345.jpg';

interface HvacMascotProps {
  size?: 'sm' | 'md' | 'lg';
  speechEs?: string;
  className?: string;
}

export function HvacMascot({
  size = 'md',
  speechEs,
  className = '',
}: HvacMascotProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'lg'
      ? 'w-28 h-28 sm:w-32 sm:h-32 rounded-3xl'
      : 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl';

  return (
    <div className={`flex items-center gap-3.5 ${className}`}>
      <div
        className={`${dims} relative shrink-0 overflow-hidden border-2 border-[#00D6C5]/60 bg-[#1B3152] shadow-[0_12px_30px_rgba(0,214,197,0.18)]`}
      >
        {failed ? (
          <div className="w-full h-full bg-gradient-to-br from-[#244D68] to-[#101D32] flex flex-col items-center justify-center text-white p-2">
            <HardHat className="w-8 h-8 text-[#00D6C5]" aria-hidden="true" />
            <span className="font-mono text-[10px] font-bold tracking-wider mt-1">
              HVAC
            </span>
          </div>
        ) : (
          <img
            src={HVAC_MASCOT_IMAGE}
            alt="Mascota ingeniero HVAC con casco blanco HVAC y uniforme azul industrial"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        )}
      </div>

      {speechEs && (
        <div className="bg-[#182B49]/95 dark:bg-[#172B47]/95 text-white border border-[#2D5578] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-snug max-w-xs shadow-lg">
          {speechEs}
        </div>
      )}
    </div>
  );
}

export function EngineerAvatar({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const dims =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
      ? 'w-16 h-16'
      : 'w-11 h-11';

  return (
    <div
      className={`${dims} rounded-full overflow-hidden border-2 border-[#00D6C5]/75 bg-[#1B3152] shrink-0 shadow-[0_0_16px_rgba(0,214,197,0.2)] ${className}`}
    >
      {failed ? (
        <div className="w-full h-full bg-gradient-to-br from-[#168BFF] to-[#101D32] flex items-center justify-center text-white font-display font-bold text-sm">
          IE
        </div>
      ) : (
        <img
          src={ENGINEER_AVATAR_IMAGE}
          alt="Avatar de Ingeniero de Procesos HVAC"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}
