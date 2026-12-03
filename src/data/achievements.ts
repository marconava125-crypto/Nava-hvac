import { UserProgress } from '../types/learning';

export interface AchievementBadge {
  id: string;
  titleEs: string;
  descriptionEs: string;
  tier: 'Bronce' | 'Plata' | 'Oro';
  unlocked: boolean;
  progressText: string;
}

export interface DailyChallenge {
  id: string;
  titleEs: string;
  descriptionEs: string;
  xpBonus: number;
  completed: boolean;
  claimed: boolean;
  progressLabel: string;
  actionTarget: 'lesson' | 'coach' | 'srs' | 'listening';
}

export function computeAchievements(progress: UserProgress): AchievementBadge[] {
  const masteredCount = progress.masteredLessonIds.length;
  const srsReviewed = Object.values(progress.srsCards).filter(
    (c) => c.repetitions >= 1
  ).length;
  const perfectScores = Object.values(progress.lessonScores).filter(
    (s) => s === 100
  ).length;
  const mfgMastered = ['mfg-1', 'mfg-2', 'mfg-3'].filter((id) =>
    progress.masteredLessonIds.includes(id)
  ).length;
  const dailyBlocksDone = Object.values(progress.dailyPlanBlocks).filter(Boolean).length;

  return [
    {
      id: 'first-mastery',
      titleEs: 'Primera Certificación',
      descriptionEs: 'Domina tu primera lección con ≥80% de precisión.',
      tier: 'Bronce',
      unlocked: masteredCount >= 1,
      progressText: `${Math.min(1, masteredCount)}/1 lección`,
    },
    {
      id: 'cefr-calibrated',
      titleEs: 'Diagnóstico MCER',
      descriptionEs: 'Completa la evaluación inicial de 7 competencias.',
      tier: 'Bronce',
      unlocked: progress.diagnosticCompleted,
      progressText: progress.diagnosticCompleted ? 'Completado' : 'Pendiente',
    },
    {
      id: 'zero-defect',
      titleEs: 'Cero Defectos (100%)',
      descriptionEs: 'Logra 100% de precisión en cualquier lección técnica.',
      tier: 'Plata',
      unlocked: perfectScores >= 1,
      progressText: `${Math.min(1, perfectScores)}/1 perfecto`,
    },
    {
      id: 'architect-3d',
      titleEs: 'Ingeniero 3D y Procesos',
      descriptionEs: 'Domina las 3 lecciones del Módulo 3 (Manufactura y Sub-ensambles).',
      tier: 'Oro',
      unlocked: mfgMastered >= 3,
      progressText: `${mfgMastered}/3 lecciones`,
    },
    {
      id: 'srs-memory',
      titleEs: 'Memoria Técnica SM-2',
      descriptionEs: 'Aprende o repasa al menos 10 términos HVAC en Repaso SRS.',
      tier: 'Plata',
      unlocked: Math.max(srsReviewed, progress.masteredTermIds.length) >= 10,
      progressText: `${Math.min(10, Math.max(srsReviewed, progress.masteredTermIds.length))}/10 términos`,
    },
    {
      id: 'voice-leader',
      titleEs: 'Comunicador EE. UU.',
      descriptionEs: 'Completa una sesión en el Simulador de Juntas IA.',
      tier: 'Plata',
      unlocked: progress.dailyPlanBlocks.conversation10m || progress.skills.conversation >= 60,
      progressText: progress.dailyPlanBlocks.conversation10m ? 'Completado' : 'Pendiente',
    },
    {
      id: 'streak-3',
      titleEs: 'Racha Industrial',
      descriptionEs: 'Mantén una racha activa de 3 días consecutivos o más.',
      tier: 'Oro',
      unlocked: progress.streakDays >= 3,
      progressText: `${Math.min(3, progress.streakDays)}/3 días`,
    },
    {
      id: 'daily-routine-pro',
      titleEs: 'Rutina Completa (30 min)',
      descriptionEs: 'Completa los 5 bloques del programa diario adaptativo.',
      tier: 'Oro',
      unlocked: dailyBlocksDone >= 5,
      progressText: `${dailyBlocksDone}/5 bloques`,
    },
  ];
}

export function computeDailyChallenges(progress: UserProgress): DailyChallenge[] {
  const claimed = progress.claimedChallengeIds;
  const srsActive = Object.values(progress.srsCards).filter(
    (c) => c.repetitions >= 1
  ).length;

  return [
    {
      id: 'ch-daily-xp',
      titleEs: 'Meta diaria de energía',
      descriptionEs: `Alcanza ${progress.dailyGoal} XP hoy practicando lecciones o charlas.`,
      xpBonus: 20,
      completed: progress.dailyXp >= progress.dailyGoal,
      claimed: claimed.includes('ch-daily-xp'),
      progressLabel: `${Math.min(progress.dailyXp, progress.dailyGoal)}/${progress.dailyGoal} XP`,
      actionTarget: 'lesson',
    },
    {
      id: 'ch-vocab-srs',
      titleEs: 'Retención SM-2',
      descriptionEs: 'Completa el bloque de 5 min de vocabulario HVAC.',
      xpBonus: 15,
      completed: progress.dailyPlanBlocks.vocab5m || srsActive >= 5,
      claimed: claimed.includes('ch-vocab-srs'),
      progressLabel: progress.dailyPlanBlocks.vocab5m ? 'Completado' : '5 tarjetas',
      actionTarget: 'srs',
    },
    {
      id: 'ch-ai-meeting',
      titleEs: 'Simulación con EE. UU.',
      descriptionEs: 'Practica al menos 2 turnos hablando con el Simulador IA.',
      xpBonus: 20,
      completed: progress.dailyPlanBlocks.conversation10m,
      claimed: claimed.includes('ch-ai-meeting'),
      progressLabel: progress.dailyPlanBlocks.conversation10m ? 'Completado' : '0/2 turnos',
      actionTarget: 'coach',
    },
    {
      id: 'ch-listening',
      titleEs: 'Oído técnico multi-acento',
      descriptionEs: 'Supera 1 audio real en el Laboratorio de Acentos.',
      xpBonus: 15,
      completed: progress.dailyPlanBlocks.listening5m,
      claimed: claimed.includes('ch-listening'),
      progressLabel: progress.dailyPlanBlocks.listening5m ? 'Completado' : '0/1 audio',
      actionTarget: 'listening',
    },
  ];
}
