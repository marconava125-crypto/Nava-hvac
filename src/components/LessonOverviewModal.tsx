import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Headphones,
  MessageSquare,
  PenTool,
  Play,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ExerciseType, Lesson, Unit, UserProgress } from '../types/learning';
import { HVAC_ROOFTOP_HERO_IMAGE } from './HvacMascot';

interface LessonOverviewModalProps {
  unit: Unit;
  progress: UserProgress;
  onStartLesson: (lesson: Lesson) => void;
  onClose: () => void;
}

type ModalityKey = 'listening' | 'vocabulary' | 'grammar' | 'conversation';

export function LessonOverviewModal({
  unit,
  progress,
  onStartLesson,
  onClose,
}: LessonOverviewModalProps) {
  const [heroFailed, setHeroFailed] = useState(false);

  const unitExercises = useMemo(
    () => unit.lessons.flatMap((l) => l.exercises),
    [unit]
  );

  const masteredCount = unit.lessons.filter((l) =>
    progress.masteredLessonIds.includes(l.id)
  ).length;
  const pct = Math.round((masteredCount / Math.max(1, unit.lessons.length)) * 100);

  const nextUnitLesson =
    unit.lessons.find((l) => !progress.masteredLessonIds.includes(l.id)) ??
    unit.lessons[0];

  const counts = useMemo(() => {
    const isListening = (t: ExerciseType) => t === 'listening';
    const isVocab = (t: ExerciseType) =>
      t === 'match_pairs' || t === 'image_match' || t === 'multiple_choice';
    const isGrammar = (t: ExerciseType) =>
      t === 'fill_blank' || t === 'word_bank' || t === 'spot_error';
    const isConv = (t: ExerciseType) =>
      t === 'speaking' || t === 'complete_conversation';

    return {
      listening: unitExercises.filter((e) => isListening(e.type)).length,
      vocabulary: unitExercises.filter((e) => isVocab(e.type)).length,
      grammar: unitExercises.filter((e) => isGrammar(e.type)).length,
      conversation: unitExercises.filter((e) => isConv(e.type)).length,
    };
  }, [unitExercises]);

  const launchModalityDrill = (modality: ModalityKey) => {
    const matcher: Record<ModalityKey, (t: ExerciseType) => boolean> = {
      listening: (t) => t === 'listening',
      vocabulary: (t) =>
        t === 'match_pairs' || t === 'image_match' || t === 'multiple_choice',
      grammar: (t) =>
        t === 'fill_blank' || t === 'word_bank' || t === 'spot_error',
      conversation: (t) => t === 'speaking' || t === 'complete_conversation',
    };

    const titleMap: Record<ModalityKey, { es: string; en: string }> = {
      listening: { es: 'Práctica de Listening', en: 'Listening Focus' },
      vocabulary: { es: 'Vocabulario Técnico', en: 'Technical Vocabulary' },
      grammar: { es: 'Gramática Aplicada', en: 'Grammar Focus' },
      conversation: { es: 'Conversación y Voz', en: 'Speaking & Dialogue' },
    };

    const filtered = unitExercises.filter((e) => matcher[modality](e.type));
    if (filtered.length === 0) {
      onStartLesson(nextUnitLesson);
      return;
    }

    onStartLesson({
      id: `${unit.id}-${modality}-focus`,
      unitId: unit.id,
      number: `${unit.order}.★`,
      titleEs: `${titleMap[modality].es} · ${unit.titleEn}`,
      titleEn: titleMap[modality].en,
      focusEs: `Sesión enfocada en ${titleMap[modality].es.toLowerCase()}`,
      xpReward: 15,
      exercises: filtered.slice(0, 5),
    });
  };

  const modalityRows: Array<{
    key: ModalityKey;
    title: string;
    subtitle: string;
    count: number;
    icon: typeof Headphones;
    iconBg: string;
    iconColor: string;
  }> = [
    {
      key: 'listening',
      title: 'Listening',
      subtitle: 'Listen and answer',
      count: counts.listening,
      icon: Headphones,
      iconBg: 'bg-[#168BFF]/20 border-[#168BFF]/40',
      iconColor: 'text-[#38BDF8]',
    },
    {
      key: 'vocabulary',
      title: 'Vocabulary',
      subtitle: 'Learn key terms',
      count: counts.vocabulary,
      icon: BookOpen,
      iconBg: 'bg-[#00D6C5]/15 border-[#00D6C5]/40',
      iconColor: 'text-[#00D6C5]',
    },
    {
      key: 'grammar',
      title: 'Grammar',
      subtitle: 'Complete the sentences',
      count: counts.grammar,
      icon: PenTool,
      iconBg: 'bg-[#FFC857]/15 border-[#FFC857]/40',
      iconColor: 'text-[#FFC857]',
    },
    {
      key: 'conversation',
      title: 'Conversation',
      subtitle: 'Practice a dialogue',
      count: counts.conversation,
      icon: MessageSquare,
      iconBg: 'bg-[#00D6C5]/20 border-[#00D6C5]/50',
      iconColor: 'text-[#00D6C5]',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Resumen de ${unit.titleEn}`}
      className="fixed inset-0 z-50 bg-[#0A1324]/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-xl bg-white dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-3xl overflow-hidden shadow-2xl my-auto"
      >
        {/* Top Bar inside Modal */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-50 dark:bg-[#0D182A] border-b border-slate-200 dark:border-[#1E3B58]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-[#168BFF] dark:hover:text-[#00D6C5]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver</span>
          </button>
          <span className="font-display text-sm font-bold text-[#101D32] dark:text-white">
            Lesson Overview
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1A2F4E]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Hero Image Header */}
        <div className="relative h-44 sm:h-52 w-full bg-[#101D32] overflow-hidden">
          {!heroFailed ? (
            <img
              src={unit.order === 2 ? HVAC_ROOFTOP_HERO_IMAGE : unit.imageUrl}
              alt={unit.titleEn}
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#244D68] to-[#101D32]" />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101D32] via-[#101D32]/55 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-4 left-5 right-5 text-white space-y-1">
            <p className="font-mono text-xs font-semibold text-[#00D6C5]">
              Módulo 0{unit.order} · {unit.lessons.length} lecciones
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              {unit.titleEn}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 line-clamp-2">
              {unit.descriptionEs}
            </p>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-5">
          {/* Module Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Progreso del módulo (umbral ≥80%)
              </span>
              <span className="font-mono font-bold text-[#101D32] dark:text-[#00D6C5] tabular-nums">
                {masteredCount} / {unit.lessons.length} · {pct}%
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 dark:bg-[#1A2F4E] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* 4 Stacked Modality Cards matching Reference */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Practicar por actividad
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {modalityRows.map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => launchModalityDrill(row.key)}
                    className="min-h-[64px] text-left p-3.5 rounded-2xl bg-slate-50 dark:bg-[#172B47] hover:bg-slate-100 dark:hover:bg-[#1F3A5F] border border-slate-200 dark:border-[#244D68] transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${row.iconBg}`}
                      >
                        <Icon className={`w-5 h-5 ${row.iconColor}`} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#101D32] dark:text-white truncate">
                          {row.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                          {row.subtitle} · {row.count}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 dark:text-slate-300 group-hover:translate-x-0.5 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Individual Lessons Quick Selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Lecciones del módulo
            </p>
            <div className="space-y-2">
              {unit.lessons.map((lesson) => {
                const isMastered = progress.masteredLessonIds.includes(lesson.id);
                const best = progress.lessonScores[lesson.id];
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onStartLesson(lesson)}
                    className="w-full min-h-[52px] text-left px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#13243E] hover:bg-slate-100 dark:hover:bg-[#1B3458] border border-slate-200 dark:border-[#244D68] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                          isMastered
                            ? 'bg-[#00D6C5]/20 text-[#00D6C5] border border-[#00D6C5]/40'
                            : 'bg-[#168BFF]/20 text-[#168BFF] dark:text-sky-300 border border-[#168BFF]/30'
                        }`}
                      >
                        {isMastered ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          lesson.number
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#101D32] dark:text-white truncate">
                          {lesson.titleEs}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {lesson.exercises.length} ejercicios · +{lesson.xpReward} XP
                          {best !== undefined ? ` · Mejor: ${best}%` : ''}
                        </p>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-[#00D6C5] shrink-0 fill-current" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Turquoise Start CTA matching Reference */}
          <button
            type="button"
            onClick={() => onStartLesson(nextUnitLesson)}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-base font-bold text-[#101D32] bg-gradient-to-r from-[#00D6C5] to-[#1CE8D6] hover:brightness-105 active:scale-[0.985] rounded-2xl shadow-[0_10px_28px_rgba(0,214,197,0.28)] transition-all"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>Start Lesson · {nextUnitLesson.number}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
