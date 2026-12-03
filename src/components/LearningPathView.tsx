import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Cog,
  Compass,
  Flame,
  Gift,
  GraduationCap,
  Headphones,
  Layers,
  MessageSquare,
  Pencil,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeDailyChallenges,
  DailyChallenge,
} from '../data/achievements';
import {
  DailyPlanBlocks,
  Lesson,
  Unit,
  UserProgress,
} from '../types/learning';
import {
  AdaptiveRecommendation,
  buildPersonalizedRecommendations,
} from '../utils/recommendations';
import { EngineerAvatar, HvacMascot } from './HvacMascot';
import { ProToolTab } from './ProToolsView';

interface LearningPathViewProps {
  units: Unit[];
  progress: UserProgress;
  nextLesson: Lesson;
  displayName?: string;
  onUpdateDisplayName: (name: string) => void;
  onStartLesson: (lesson: Lesson) => void;
  onInspectUnit: (unit: Unit) => void;
  onOpenCoach: () => void;
  onOpenSrs: () => void;
  onOpenTools: (tab: ProToolTab) => void;
  onOpenDiagnostic: () => void;
  onOpenAchievements: () => void;
  onLaunchAdaptiveEval: () => void;
  onLaunchRecommendation: (rec: AdaptiveRecommendation) => void;
  onClaimChallenge: (challengeId: string, xpBonus: number) => void;
}

export function LearningPathView({
  units,
  progress,
  nextLesson,
  displayName,
  onUpdateDisplayName,
  onStartLesson,
  onInspectUnit,
  onOpenCoach,
  onOpenSrs,
  onOpenTools,
  onOpenDiagnostic,
  onOpenAchievements,
  onLaunchAdaptiveEval,
  onLaunchRecommendation,
  onClaimChallenge,
}: LearningPathViewProps) {
  const [expandedUnitId, setExpandedUnitId] = useState<string>(
    () => nextLesson.unitId || units[0]?.id || 'unit-fundamentals'
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  const resolvedName = (displayName ?? '').trim();

  const totalLessons = units.reduce((acc, u) => acc + u.lessons.length, 0);
  const masteredCount = progress.masteredLessonIds.length;
  const overallPct = Math.round((masteredCount / Math.max(1, totalLessons)) * 100);

  const challenges = useMemo(() => computeDailyChallenges(progress), [progress]);
  const featuredChallenge =
    challenges.find((c) => c.completed && !c.claimed) ??
    challenges.find((c) => !c.completed) ??
    challenges[0];

  const recommendations = useMemo(
    () => buildPersonalizedRecommendations(progress),
    [progress]
  );

  const dailyBlocksDoneCount = Object.values(progress.dailyPlanBlocks).filter(Boolean).length;
  const grammarLesson = units[0]?.lessons[0] ?? nextLesson;

  const findUnit = (id: string) => units.find((u) => u.id === id) ?? units[0];

  const trainingModules: Array<{
    id: string;
    title: string;
    subtitle: string;
    icon: typeof Cog;
    accentColor: string;
    bgGlow: string;
    progressLabel: string;
    onClick: () => void;
  }> = [
    {
      id: 'mod-manufacturing',
      title: 'Manufacturing English',
      subtitle: 'Process English',
      icon: Cog,
      accentColor: 'text-[#38BDF8]',
      bgGlow: 'bg-[#168BFF]/20 border-[#168BFF]/40',
      progressLabel: `${
        findUnit('unit-manufacturing').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-manufacturing').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-manufacturing')),
    },
    {
      id: 'mod-hvac',
      title: 'HVAC Technical English',
      subtitle: 'Technical English',
      icon: Wrench,
      accentColor: 'text-[#FFC857]',
      bgGlow: 'bg-[#FFC857]/15 border-[#FFC857]/40',
      progressLabel: `${
        findUnit('unit-hvac').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-hvac').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-hvac')),
    },
    {
      id: 'mod-engineering',
      title: 'Engineering English',
      subtitle: 'NPI & 3D Assembly',
      icon: Compass,
      accentColor: 'text-[#00D6C5]',
      bgGlow: 'bg-[#00D6C5]/15 border-[#00D6C5]/40',
      progressLabel: `${
        findUnit('unit-npi').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-npi').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-npi')),
    },
    {
      id: 'mod-quality',
      title: 'Quality & Production',
      subtitle: '5 Whys & CAPA',
      icon: ShieldCheck,
      accentColor: 'text-[#38BDF8]',
      bgGlow: 'bg-[#168BFF]/20 border-[#168BFF]/40',
      progressLabel: `${
        findUnit('unit-quality').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-quality').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-quality')),
    },
    {
      id: 'mod-meetings',
      title: 'Business Meetings',
      subtitle: 'Business English',
      icon: Users,
      accentColor: 'text-[#00D6C5]',
      bgGlow: 'bg-[#00D6C5]/15 border-[#00D6C5]/40',
      progressLabel: `${
        findUnit('unit-business').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-business').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-business')),
    },
    {
      id: 'mod-sap-kanban',
      title: 'SAP & Kanban',
      subtitle: 'ERP & Pull System',
      icon: Layers,
      accentColor: 'text-[#38BDF8]',
      bgGlow: 'bg-sky-500/20 border-sky-400/40',
      progressLabel: `${
        findUnit('unit-sap-kanban').lessons.filter((l) =>
          progress.masteredLessonIds.includes(l.id)
        ).length
      }/${findUnit('unit-sap-kanban').lessons.length}`,
      onClick: () => onInspectUnit(findUnit('unit-sap-kanban')),
    },
    {
      id: 'mod-coach',
      title: 'AI Speaking Coach',
      subtitle: 'Conversation Practice',
      icon: Bot,
      accentColor: 'text-[#FFC857]',
      bgGlow: 'bg-gradient-to-br from-[#168BFF]/30 to-[#00D6C5]/25 border-[#00D6C5]/50',
      progressLabel: 'Live IA',
      onClick: onOpenCoach,
    },
  ];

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

  const dailyPlanItems: Array<{
    key: keyof DailyPlanBlocks;
    duration: string;
    titleEs: string;
    descEs: string;
    icon: typeof BookOpen;
    onClick: () => void;
  }> = [
    {
      key: 'vocab5m',
      duration: '5 min',
      titleEs: 'Vocabulario SRS',
      descEs: 'Repaso SM-2 priorizando olvidos',
      icon: BookOpen,
      onClick: onOpenSrs,
    },
    {
      key: 'grammar5m',
      duration: '5 min',
      titleEs: 'Gramática Aplicada',
      descEs: 'Voz pasiva, reportes y conectores',
      icon: Sparkles,
      onClick: () => onStartLesson(grammarLesson),
    },
    {
      key: 'conversation10m',
      duration: '10 min',
      titleEs: 'AI Speaking Coach',
      descEs: 'Simula juntas y corrige tu voz',
      icon: MessageSquare,
      onClick: onOpenCoach,
    },
    {
      key: 'listening5m',
      duration: '5 min',
      titleEs: 'Lab de Acentos',
      descEs: 'Oído técnico con voces EE. UU.',
      icon: Headphones,
      onClick: () => onOpenTools('listening'),
    },
    {
      key: 'evaluation5m',
      duration: '5 min',
      titleEs: 'Mini-Evaluación',
      descEs: 'Refuerza errores y puntos débiles',
      icon: Award,
      onClick: onLaunchAdaptiveEval,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* FLAGSHIP HERO DASHBOARD MATCHING REFERENCE */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#132541] via-[#101D32] to-[#1A3557] text-white border border-[#244D68] p-5 sm:p-7 shadow-[0_20px_50px_rgba(7,15,30,0.45)]">
        {/* Soft turquoise/blue radial ambient glow */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#00D6C5]/12 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#168BFF]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Side: Greeting, Mascot, Slogan & 4 KPI Cards */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <EngineerAvatar size="md" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#00D6C5] tracking-wide">
                    Learn English. Grow Your Career.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      {resolvedName ? `Hello, ${resolvedName}!` : 'Hello, Engineer!'}
                    </h1>
                    {!isEditingName && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftName(resolvedName);
                          setIsEditingName(true);
                        }}
                        aria-label={resolvedName ? 'Cambiar tu nombre' : 'Pon tu nombre'}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>{resolvedName ? 'Cambiar' : 'Pon tu nombre'}</span>
                      </button>
                    )}
                  </div>
                  {isEditingName ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onUpdateDisplayName(draftName.trim());
                        setIsEditingName(false);
                      }}
                      className="flex flex-wrap items-center gap-2 mt-2"
                    >
                      <input
                        type="text"
                        maxLength={50}
                        autoFocus
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder="Escribe tu nombre..."
                        className="min-h-[38px] px-3 py-1.5 text-xs sm:text-sm rounded-xl bg-[#0D182A] border border-[#244D68] text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00D6C5]"
                      />
                      <button
                        type="submit"
                        className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-[#101D32] bg-[#00D6C5] hover:bg-[#22EAD9] rounded-xl transition-colors"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingName(false)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-300">
                      ¿Listo para mejorar tu inglés técnico HVAC hoy?
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenDiagnostic}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#00D6C5] bg-[#183052] hover:bg-[#1E3B65] border border-[#244D68] rounded-xl shrink-0 transition-colors"
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>
                  {progress.diagnosticCompleted ? 'Recalibrar MCER' : 'Evaluar MCER'}
                </span>
              </button>
            </div>

            {/* 4 KPI Tiles matching Reference: Current Level, Course Progress, Day Streak, XP */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={onOpenDiagnostic}
                className="text-left p-3.5 rounded-2xl bg-[#182B49]/95 hover:bg-[#1E365A] border border-[#244D68] transition-colors"
              >
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {progress.cefrLevel}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">Current Level</p>
              </button>

              <div className="p-3.5 rounded-2xl bg-[#182B49]/95 border border-[#244D68]">
                <p className="font-mono text-2xl font-bold text-[#00D6C5] tabular-nums">
                  {overallPct}%
                </p>
                <p className="text-xs text-slate-300 mt-0.5">Course Progress</p>
                <div className="h-1.5 w-full bg-[#101D32] rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full transition-all duration-300"
                    style={{ width: `${overallPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#182B49]/95 border border-[#244D68] flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFC857]/15 border border-[#FFC857]/30 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-[#FFC857]" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-white tabular-nums leading-none">
                    {progress.streakDays}
                  </p>
                  <p className="text-xs text-slate-300 mt-1">Day Streak</p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#182B49]/95 border border-[#244D68] flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFC857]/15 border border-[#FFC857]/30 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-[#FFC857]" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-white tabular-nums leading-none">
                    {progress.xp}
                  </p>
                  <p className="text-xs text-slate-300 mt-1">XP</p>
                </div>
              </div>
            </div>

            {/* Continue Learning Featured Strip */}
            <div className="rounded-2xl bg-gradient-to-r from-[#1B355B] to-[#1E4468] border border-[#2B5A82] p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#101D32]/80 border border-[#00D6C5]/40 flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-[#00D6C5]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#00D6C5]">
                    Continue Learning · Next Lesson
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {nextLesson.number} · {nextLesson.titleEn}
                  </p>
                  <p className="text-xs text-slate-300 truncate">
                    {nextLesson.titleEs} · +{nextLesson.xpReward} XP
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartLesson(nextLesson)}
                aria-label={`Continuar lección ${nextLesson.titleEs}`}
                className="w-12 h-12 rounded-full bg-gradient-to-br from-[#00D6C5] to-[#168BFF] text-[#101D32] flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(0,214,197,0.35)] hover:scale-105 active:scale-95 transition-transform"
              >
                <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Side: 3D HVAC Mascot + Daily Challenge Spotlight */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[#162844]/95 border border-[#244D68] p-4 sm:p-5 flex items-center gap-4">
              <HvacMascot size="lg" />
              <div className="space-y-2 min-w-0">
                <p className="text-xs font-semibold text-[#00D6C5]">
                  Coach Leo · HVAC Process Pro
                </p>
                <p className="text-sm text-slate-100 leading-snug">
                  “Domina sub-ensambles 3D, brazing, SMED y juntas con EE. UU. con precisión ≥80%.”
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onOpenCoach}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hablar con IA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectUnit(findUnit('unit-fundamentals'))}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#101D32] hover:bg-[#1E365A] border border-[#244D68] rounded-xl transition-colors"
                  >
                    <span>Módulo 1</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Daily Challenge Card matching Reference Screen #8 */}
            {featuredChallenge && (
              <div className="rounded-2xl bg-gradient-to-br from-[#192F50] to-[#13233C] border border-[#FFC857]/35 p-4 sm:p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FFC857]">
                    <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Daily Challenge · +{featuredChallenge.xpBonus} XP</span>
                  </div>
                  <p className="font-display text-base font-bold text-white truncate">
                    {featuredChallenge.titleEs}
                  </p>
                  <p className="text-xs text-slate-300 line-clamp-2">
                    {featuredChallenge.descriptionEs}
                  </p>
                  <div className="pt-1.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={featuredChallenge.claimed}
                      onClick={() => handleChallengeAction(featuredChallenge)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#101D32] bg-[#FFC857] hover:bg-[#FFD37A] disabled:opacity-60 rounded-xl transition-colors"
                    >
                      <span>
                        {featuredChallenge.claimed
                          ? 'Bono reclamado'
                          : featuredChallenge.completed
                          ? `Claim +${featuredChallenge.xpBonus} XP`
                          : 'Start Challenge'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAchievements}
                      className="min-h-[40px] px-2.5 py-2 text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-2"
                    >
                      Ver logros
                    </button>
                  </div>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-[#FFC857]/15 border border-[#FFC857]/35 flex items-center justify-center shrink-0">
                  <Gift className="w-7 h-7 text-[#FFC857]" aria-hidden="true" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* YOUR TRAINING MODULES (6 Dedicated Visual Cards matching User Spec) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#101D32] dark:text-white">
              Your Training Modules
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Selecciona un área para abrir su resumen interactivo o practicar conversación con IA.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onInspectUnit(findUnit('unit-fundamentals'))}
            className="text-xs sm:text-sm font-semibold text-[#168BFF] dark:text-[#00D6C5] hover:underline underline-offset-2"
          >
            Ver Módulo 1: Fundamentals →
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
          {trainingModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={mod.onClick}
                className={`group text-left rounded-2xl bg-white dark:bg-[#172B47] hover:bg-slate-50 dark:hover:bg-[#1D3557] border border-slate-200 dark:border-[#244D68] hover:border-[#168BFF] dark:hover:border-[#00D6C5]/70 p-4 sm:p-5 transition-all active:scale-[0.985] flex flex-col justify-between gap-4 shadow-xs ${
                  mod.id === 'mod-coach' ? 'col-span-2 md:col-span-3' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${mod.bgGlow}`}
                  >
                    <Icon className={`w-6 h-6 ${mod.accentColor}`} aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-300 tabular-nums">
                    {mod.progressLabel}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#101D32] dark:text-white leading-snug">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {mod.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* PERSONALIZED RECOMMENDATIONS */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-[#168BFF] dark:text-[#00D6C5] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                Próximas Prácticas Recomendadas
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Ajustadas automáticamente a tu nivel MCER {progress.cefrLevel}, errores y memoria SM-2.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-[#244D68] bg-slate-50 dark:bg-[#101D32] flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#168BFF] dark:text-[#00D6C5]">
                    {rec.skillLabelEs}
                  </span>
                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {rec.scorePct}%
                  </span>
                </div>
                <p className="font-display text-base font-bold text-[#101D32] dark:text-white">
                  {rec.titleEs}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rec.reasonEs}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onLaunchRecommendation(rec)}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl transition-colors"
              >
                <span>{rec.actionLabelEs}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 30-MINUTE DAILY ADAPTIVE PROGRAM */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#00D6C5] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                Rutina Diaria Adaptativa (30 minutos)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                5 bloques breves para mantener continuidad entre juntas de planta.
              </p>
            </div>
          </div>

          <span className="font-mono text-xs font-bold text-[#101D32] dark:text-[#00D6C5] tabular-nums">
            {dailyBlocksDoneCount}/5 bloques hoy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {dailyPlanItems.map((item) => {
            const Icon = item.icon;
            const done = progress.dailyPlanBlocks[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`min-h-[104px] text-left p-4 rounded-2xl border transition-all active:scale-[0.98] flex flex-col justify-between space-y-3 ${
                  done
                    ? 'bg-teal-50/70 dark:bg-[#0E2F3A] border-[#00D6C5]/60'
                    : 'bg-slate-50 dark:bg-[#101D32] border-slate-200 dark:border-[#244D68] hover:border-[#168BFF] dark:hover:border-[#00D6C5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {item.duration}
                  </span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00D6C5] shrink-0" aria-hidden="true" />
                  ) : (
                    <Icon className="w-4 h-4 text-[#168BFF] dark:text-[#00D6C5] shrink-0" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-[#101D32] dark:text-white">
                    {item.titleEs}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    {item.descEs}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* FULL 6-MODULE CURRICULUM PATH */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#101D32] dark:text-white">
            Ruta Completa (6 Módulos · 18 Lecciones)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Requiere ≥80% de precisión para acreditar dominio real.
          </p>
        </div>

        <div className="space-y-4">
          {units.map((unit) => {
            const unitMastered = unit.lessons.filter((l) =>
              progress.masteredLessonIds.includes(l.id)
            ).length;
            const unitPct = Math.round((unitMastered / unit.lessons.length) * 100);
            const isExpanded = expandedUnitId === unit.id;

            return (
              <div
                key={unit.id}
                className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl overflow-hidden transition-colors"
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={unit.imageUrl}
                      alt={unit.titleEs}
                      referrerPolicy="no-referrer"
                      className="w-16 h-14 rounded-xl object-cover shrink-0 bg-[#101D32]"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="font-mono text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5]">
                        Módulo 0{unit.order} · {unitMastered}/{unit.lessons.length} dominadas ({unitPct}%)
                      </p>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#101D32] dark:text-white truncate">
                        {unit.titleEs}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-1">
                        {unit.descriptionEs}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectUnit(unit)}
                      className="min-h-[42px] px-3.5 py-2 text-xs font-bold text-[#101D32] dark:text-[#101D32] bg-[#00D6C5] hover:bg-[#22EAD9] rounded-xl transition-colors"
                    >
                      Resumen
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUnitId((prev) => (prev === unit.id ? '' : unit.id))
                      }
                      aria-expanded={isExpanded}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
                    >
                      <span>{isExpanded ? 'Ocultar' : 'Lecciones'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-100 dark:border-[#244D68]/70 space-y-2.5 bg-slate-50/70 dark:bg-[#101D32]/60">
                    {unit.lessons.map((lesson) => {
                      const isMastered = progress.masteredLessonIds.includes(lesson.id);
                      const bestScore = progress.lessonScores[lesson.id];
                      const isNext = nextLesson.id === lesson.id;

                      return (
                        <div
                          key={lesson.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border ${
                            isNext
                              ? 'bg-sky-50/80 dark:bg-[#183354] border-[#168BFF] dark:border-[#00D6C5]'
                              : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                                isMastered
                                  ? 'bg-[#00D6C5] text-[#101D32]'
                                  : isNext
                                  ? 'bg-[#168BFF] text-white'
                                  : 'bg-slate-100 dark:bg-[#101D32] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {isMastered ? (
                                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                lesson.number
                              )}
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                                <span>{lesson.titleEn}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">+{lesson.xpReward} XP</span>
                                {bestScore !== undefined && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono font-semibold text-[#00D6C5]">
                                      Mejor: {bestScore}%
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="font-display text-sm sm:text-base font-bold text-[#101D32] dark:text-white">
                                {lesson.titleEs}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                {lesson.focusEs} · {lesson.exercises.length} ejercicios
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onStartLesson(lesson)}
                            className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-xl shrink-0 transition-colors ${
                              isNext
                                ? 'bg-[#00D6C5] hover:bg-[#22EAD9] text-[#101D32]'
                                : isMastered
                                ? 'bg-slate-100 dark:bg-[#101D32] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-[#244D68]'
                                : 'bg-[#168BFF] hover:bg-[#0D7AE6] text-white'
                            }`}
                          >
                            {isMastered ? (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Repasar</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                <span>Practicar</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
