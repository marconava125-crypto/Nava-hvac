import { useMemo } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gift,
  Lock,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  computeAchievements,
  computeDailyChallenges,
  DailyChallenge,
} from '../data/achievements';
import { Lesson, UserProgress } from '../types/learning';
import { HvacMascot } from './HvacMascot';
import { ProToolTab } from './ProToolsView';

interface AchievementsViewProps {
  progress: UserProgress;
  nextLesson: Lesson;
  onStartLesson: (lesson: Lesson) => void;
  onOpenCoach: () => void;
  onOpenSrs: () => void;
  onOpenTools: (tab: ProToolTab) => void;
  onClaimChallenge: (challengeId: string, xpBonus: number) => void;
}

export function AchievementsView({
  progress,
  nextLesson,
  onStartLesson,
  onOpenCoach,
  onOpenSrs,
  onOpenTools,
  onClaimChallenge,
}: AchievementsViewProps) {
  const achievements = useMemo(() => computeAchievements(progress), [progress]);
  const unlockedBadges = achievements.filter((a) => a.unlocked);
  const dailyChallenges = useMemo(
    () => computeDailyChallenges(progress),
    [progress]
  );

  const handleChallengeAction = (ch: DailyChallenge) => {
    if (ch.completed && !ch.claimed) {
      onClaimChallenge(ch.id, ch.xpBonus);
      return;
    }
    if (ch.actionTarget === 'lesson') onStartLesson(nextLesson);
    else if (ch.actionTarget === 'coach') onOpenCoach();
    else if (ch.actionTarget === 'srs') onOpenSrs();
    else if (ch.actionTarget === 'listening') onOpenTools('listening');
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Celebratory Hero Showcase matching Reference Screens #5 & #8 */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#162844] via-[#101D32] to-[#1D3B60] text-white border border-[#244D68] p-6 sm:p-8 shadow-xl">
        <div
          className="pointer-events-none absolute -top-20 right-10 w-64 h-64 rounded-full bg-[#FFC857]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <HvacMascot size="lg" />
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FFC857]">
                HVAC Achievements & Rewards
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {unlockedBadges.length > 0
                  ? `¡Llevas ${unlockedBadges.length} medallas desbloqueadas!`
                  : 'Desbloquea tus primeras medallas HVAC'}
              </h1>
              <p className="text-sm text-slate-300 max-w-xl">
                Cada lección dominada con ≥80%, sesión de Charla IA y reto diario suma XP y desbloquea trofeos industriales.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-[#101D32]/90 border border-[#FFC857]/40 rounded-2xl p-4 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-[#FFC857]/15 border border-[#FFC857]/40 flex items-center justify-center">
              <Trophy className="w-6 h-6 text-[#FFC857]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#FFC857] tabular-nums leading-none">
                {unlockedBadges.length}/{achievements.length}
              </p>
              <p className="text-xs text-slate-300 mt-1">Medallas activas</p>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Challenges Spotlight matching Screen #8 */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[#FFC857]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                Daily Challenges
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Completa retos diarios para ganar XP extra y proteger tu racha de {progress.streakDays} días.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#FFC857]">
            <Flame className="w-4 h-4" aria-hidden="true" />
            <span>{progress.streakDays}-day streak</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {dailyChallenges.map((ch) => (
            <div
              key={ch.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                ch.claimed
                  ? 'bg-emerald-50/70 dark:bg-[#0F3534] border-[#00D6C5]/70'
                  : ch.completed
                  ? 'bg-amber-50/80 dark:bg-[#2A261E] border-[#FFC857]/70'
                  : 'bg-slate-50 dark:bg-[#101D32] border-slate-200 dark:border-[#244D68]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[#FFC857]">
                    <Gift className="w-3.5 h-3.5" aria-hidden="true" />+{ch.xpBonus} XP
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-300 tabular-nums">
                    {ch.progressLabel}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-[#101D32] dark:text-white">
                  {ch.titleEs}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ch.descriptionEs}
                </p>
              </div>

              <button
                type="button"
                disabled={ch.claimed}
                onClick={() => handleChallengeAction(ch)}
                className={`min-h-[42px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors ${
                  ch.claimed
                    ? 'bg-[#00D6C5]/20 text-[#00D6C5] cursor-default'
                    : ch.completed
                    ? 'bg-[#FFC857] hover:bg-[#FFD37A] text-[#101D32]'
                    : 'bg-[#168BFF] hover:bg-[#0D7AE6] text-white'
                }`}
              >
                {ch.claimed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Reclamado</span>
                  </>
                ) : ch.completed ? (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Claim +{ch.xpBonus} XP</span>
                  </>
                ) : (
                  <>
                    <span>Start Challenge</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Badges & Medals Showcase */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#00D6C5]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
              Vitrina de Medallas y Trofeos HVAC
            </h2>
          </div>
          <span className="font-mono text-xs font-bold text-[#00D6C5] tabular-nums">
            {unlockedBadges.length}/{achievements.length} obtenidas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {achievements.map((badge) => {
            const tierColor =
              badge.tier === 'Oro'
                ? 'text-[#FFC857]'
                : badge.tier === 'Plata'
                ? 'text-[#38BDF8]'
                : 'text-orange-400';
            return (
              <article
                key={badge.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  badge.unlocked
                    ? 'bg-slate-50 dark:bg-[#101D32] border-[#00D6C5]/70 shadow-[0_8px_22px_rgba(0,214,197,0.1)]'
                    : 'bg-slate-50/50 dark:bg-[#101D32]/60 border-slate-200 dark:border-[#244D68] opacity-85'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${
                        badge.unlocked
                          ? 'bg-[#FFC857]/15 border-[#FFC857]/50'
                          : 'bg-slate-100 dark:bg-[#172B47] border-slate-200 dark:border-[#244D68]'
                      }`}
                    >
                      {badge.unlocked ? (
                        <Trophy className={`w-5 h-5 ${tierColor}`} aria-hidden="true" />
                      ) : (
                        <Lock
                          className="w-4 h-4 text-slate-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className={`text-xs font-bold ${tierColor}`}>
                      Medalla {badge.tier}
                    </span>
                  </div>

                  <h3 className="font-display text-sm font-bold text-[#101D32] dark:text-white">
                    {badge.titleEs}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {badge.descriptionEs}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-200 dark:border-[#244D68] flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {badge.progressText}
                  </span>
                  <span
                    className={`font-bold ${
                      badge.unlocked
                        ? 'text-[#00D6C5]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {badge.unlocked ? 'Obtenida' : 'Bloqueada'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
