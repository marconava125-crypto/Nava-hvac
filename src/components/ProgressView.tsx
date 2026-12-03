import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  Flame,
  GraduationCap,
  TrendingUp,
  Trophy,
  Volume2,
} from 'lucide-react';
import { GLOSSARY_ITEMS, UNITS } from '../data/curriculum';
import { SkillProfile, UserProgress } from '../types/learning';
import { speakEnglish } from '../utils/audio';
import {
  AdaptiveRecommendation,
  buildPersonalizedRecommendations,
} from '../utils/recommendations';
import { addDaysIso, getTodayIso } from '../utils/storage';

interface ProgressViewProps {
  progress: UserProgress;
  onOpenDiagnostic: () => void;
  onOpenCoach: () => void;
  onOpenToolsMistakes: () => void;
  onLaunchRecommendation: (rec: AdaptiveRecommendation) => void;
}

type ProgressTab = 'overview' | 'skills' | 'statistics';

const SKILL_ROWS: Array<{
  key: keyof SkillProfile;
  label: string;
  barClass: string;
}> = [
  {
    key: 'technicalVocab',
    label: 'Technical Vocabulary',
    barClass: 'from-[#168BFF] to-[#00D6C5]',
  },
  {
    key: 'listening',
    label: 'Listening',
    barClass: 'from-[#00D6C5] to-[#2DD4BF]',
  },
  {
    key: 'grammar',
    label: 'Grammar',
    barClass: 'from-[#F59E0B] to-[#FFC857]',
  },
  {
    key: 'pronunciation',
    label: 'Speaking & Pronunciation',
    barClass: 'from-[#38BDF8] to-[#168BFF]',
  },
  {
    key: 'conversation',
    label: 'Conversation (Meetings)',
    barClass: 'from-[#00D6C5] to-[#168BFF]',
  },
  {
    key: 'reading',
    label: 'Technical Reading',
    barClass: 'from-[#168BFF] to-[#60A5FA]',
  },
  {
    key: 'technicalExplanation',
    label: 'Technical Explanation',
    barClass: 'from-[#FFC857] to-[#00D6C5]',
  },
];

export function ProgressView({
  progress,
  onOpenDiagnostic,
  onOpenCoach,
  onOpenToolsMistakes,
  onLaunchRecommendation,
}: ProgressViewProps) {
  const [subTab, setSubTab] = useState<ProgressTab>('overview');

  const totalLessons = UNITS.reduce((acc, u) => acc + u.lessons.length, 0);
  const masteredLessons = progress.masteredLessonIds.length;
  const overallPct = Math.round((masteredLessons / Math.max(1, totalLessons)) * 100);

  const srsActiveCount = Object.values(progress.srsCards).filter(
    (c) => c.repetitions >= 1
  ).length;
  const vocabLearnedCount = Math.max(progress.masteredTermIds.length, srsActiveCount);

  const learnedTermsList = useMemo(() => {
    const idSet = new Set(progress.masteredTermIds);
    Object.values(progress.srsCards).forEach((c) => {
      if (c.repetitions >= 1) idSet.add(c.termId);
    });
    return GLOSSARY_ITEMS.filter((item) => idSet.has(item.id));
  }, [progress.masteredTermIds, progress.srsCards]);

  const recommendations = useMemo(
    () => buildPersonalizedRecommendations(progress),
    [progress]
  );

  const weakestSkill = useMemo(() => {
    const sorted = [...SKILL_ROWS].sort(
      (a, b) => progress.skills[a.key] - progress.skills[b.key]
    );
    return sorted[0];
  }, [progress.skills]);

  const weeklySeries = useMemo(() => {
    const today = getTodayIso();
    const days: Array<{ iso: string; label: string; xp: number }> = [];
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    for (let offset = -6; offset <= 0; offset++) {
      const iso = addDaysIso(today, offset);
      const dt = new Date(`${iso}T12:00:00`);
      const xp = progress.weeklyXp[iso] ?? (iso === today ? progress.dailyXp : 0);
      days.push({
        iso,
        label: offset === 0 ? 'Hoy' : dayNames[dt.getDay()],
        xp,
      });
    }
    const maxVal = Math.max(progress.dailyGoal, ...days.map((d) => d.xp), 20);
    return { days, maxVal };
  }, [progress.weeklyXp, progress.dailyXp, progress.dailyGoal]);

  // Large Circular Progress Ring matching Reference Screen #6
  const ringR = 52;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (overallPct / 100) * ringCirc;

  const studyHoursFormatted =
    progress.studyMinutesTotal >= 60
      ? `${(progress.studyMinutesTotal / 60).toFixed(1)} h`
      : `${progress.studyMinutesTotal} min`;

  return (
    <div className="space-y-6">
      {/* Header + Reference Segmented Switcher (Overview | Skills | Statistics) */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#101D32] dark:text-white">
              Your Progress
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Nivel MCER {progress.cefrLevel} · Seguimiento real de competencias HVAC, lecciones ≥80% y evolución semanal.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenDiagnostic}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            <span>
              {progress.diagnosticCompleted ? 'Recalibrar MCER' : 'Evaluar nivel MCER'}
            </span>
          </button>
        </div>

        {/* 3 Interactive Sub-Tabs matching Screen #6 */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl max-w-md">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'skills', label: 'Skills' },
              { id: 'statistics', label: 'Statistics' },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                  active
                    ? 'bg-[#168BFF] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#101D32] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* OVERVIEW TAB */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Circular Progress Donut Card + 3 KPI Stack matching Screen #6 */}
            <section className="lg:col-span-5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 flex items-center justify-between gap-5">
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                  <defs>
                    <linearGradient id="hvacRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#168BFF" />
                      <stop offset="100%" stopColor="#00D6C5" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="64"
                    cy="64"
                    r={ringR}
                    fill="none"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={ringR}
                    fill="none"
                    stroke="url(#hvacRingGrad)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-2xl font-bold text-[#101D32] dark:text-white tabular-nums">
                    {overallPct}%
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-300">
                    Overall Progress
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-3 min-w-0">
                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]">
                  <Flame className="w-5 h-5 text-[#FFC857] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-mono text-base font-bold text-[#101D32] dark:text-white tabular-nums leading-none">
                      {progress.streakDays}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Day Streak
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]">
                  <Trophy className="w-5 h-5 text-[#FFC857] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-mono text-base font-bold text-[#101D32] dark:text-white tabular-nums leading-none">
                      {progress.xp}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">XP</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]">
                  <Clock className="w-5 h-5 text-[#00D6C5] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-mono text-base font-bold text-[#101D32] dark:text-white tabular-nums leading-none">
                      {studyHoursFormatted}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Study Time
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Your Strengths Horizontal Skill Bars matching Screen #6 */}
            <section className="lg:col-span-7 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Your Strengths
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('skills')}
                  className="text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5] hover:underline"
                >
                  Ver las 7 competencias →
                </button>
              </div>

              <div className="space-y-3.5">
                {SKILL_ROWS.slice(0, 4).map((row) => {
                  const val = progress.skills[row.key];
                  return (
                    <div key={row.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[#101D32] dark:text-white">
                          {row.label}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                          {val}%
                        </span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 dark:bg-[#101D32] rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${row.barClass} rounded-full transition-all duration-300`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#244D68] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-[#FFC857]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Prioridad actual: <strong>{weakestSkill.label}</strong> (
                    {progress.skills[weakestSkill.key]}%)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenCoach}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-bold text-[#101D32] bg-[#00D6C5] hover:bg-[#22EAD9] rounded-xl"
                >
                  Reforzar hablando
                </button>
              </div>
            </section>
          </div>

          {/* Personalized Adaptive Recommendations */}
          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#00D6C5]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                Plan Personalizado según tus Resultados
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-[#244D68] bg-slate-50 dark:bg-[#101D32] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#168BFF] dark:text-[#00D6C5]">
                        {rec.skillLabelEs}
                      </span>
                      <span className="font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {rec.scorePct}%
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#101D32] dark:text-white">
                      {rec.titleEs}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-snug">
                      {rec.reasonEs}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchRecommendation(rec)}
                    className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl"
                  >
                    <span>{rec.actionLabelEs}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SKILLS TAB */}
      {subTab === 'skills' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Matriz Completa de 7 Competencias Técnicas
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Se actualiza automáticamente con tu diagnóstico MCER, ejercicios y Charla IA.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenToolsMistakes}
                className="min-h-[40px] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
              >
                Errores guardados ({progress.mistakeHistory.length})
              </button>
            </div>

            <div className="space-y-4">
              {SKILL_ROWS.map((row) => {
                const val = progress.skills[row.key];
                const isWeakest = weakestSkill.key === row.key;
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#101D32] dark:text-white">
                          {row.label}
                        </span>
                        {isWeakest && (
                          <span className="text-xs font-bold text-[#FFC857]">
                            · Área prioritaria
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-bold text-[#101D32] dark:text-white tabular-nums">
                        {val}%
                      </span>
                    </div>
                    <div className="h-3 w-full bg-slate-100 dark:bg-[#101D32] rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-r ${row.barClass} rounded-full transition-all duration-300`}
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Learned HVAC Words Registry */}
          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#00D6C5]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Palabras Aprendidas ({vocabLearnedCount}/{GLOSSARY_ITEMS.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Registradas desde ejercicios visuales y tarjetas SM-2
              </span>
            </div>

            {learnedTermsList.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4">
                Aún no registras términos dominados. Completa tarjetas en Vocabulario SRS o ejercicios visuales para ir llenando tu inventario técnico.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {learnedTermsList.slice(0, 12).map((term) => (
                  <div
                    key={term.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#101D32] dark:text-white truncate">
                        {term.en}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {term.es}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(term.en)}
                      aria-label={`Escuchar ${term.en}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] text-[#168BFF] dark:text-[#00D6C5] shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* STATISTICS TAB */}
      {subTab === 'statistics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Weekly XP Chart */}
            <section className="lg:col-span-7 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Evolución Semanal (Últimos 7 días)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Meta diaria actual: {progress.dailyGoal} XP · Racha: {progress.streakDays} días
                </p>
              </div>

              <div className="h-52 flex items-end justify-between gap-2 pt-4 border-b border-slate-200 dark:border-[#244D68] pb-2">
                {weeklySeries.days.map((d) => {
                  const heightPct = Math.max(
                    8,
                    Math.round((d.xp / weeklySeries.maxVal) * 100)
                  );
                  const hitGoal = d.xp >= progress.dailyGoal;
                  return (
                    <div
                      key={d.iso}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                    >
                      <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {d.xp}
                      </span>
                      <div className="w-full max-w-[38px] flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-300 ${
                            hitGoal
                              ? 'bg-[#00D6C5]'
                              : d.xp > 0
                              ? 'bg-[#168BFF]'
                              : 'bg-slate-200 dark:bg-[#101D32]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* CEFR Evolution Timeline */}
            <section className="lg:col-span-5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#00D6C5]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Evolución de Nivel MCER
                </h2>
              </div>

              <div className="space-y-2.5">
                {[...progress.cefrHistory].reverse().slice(0, 6).map((snap, idx) => (
                  <div
                    key={`${snap.dateIso}-${snap.labelEs}-${idx}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#101D32] dark:text-white truncate">
                        {snap.labelEs}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {snap.dateIso}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-sm font-bold text-[#00D6C5]">
                        MCER {snap.cefrLevel}
                      </span>
                      <p className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {snap.overallAvgPct}%
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Mastery by Module */}
          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
              Dominio por Módulo HVAC (umbral ≥80%)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {UNITS.map((unit) => {
                const done = unit.lessons.filter((l) =>
                  progress.masteredLessonIds.includes(l.id)
                ).length;
                const pct = Math.round((done / unit.lessons.length) * 100);
                return (
                  <div key={unit.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-[#101D32] dark:text-white">
                        {unit.titleEs}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-[#00D6C5] tabular-nums">
                        {done}/{unit.lessons.length} · {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 dark:bg-[#101D32] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
