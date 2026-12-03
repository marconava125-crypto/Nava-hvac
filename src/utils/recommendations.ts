import { getAllExercises } from '../data/curriculum';
import { Exercise, Lesson, SkillProfile, UserProgress } from '../types/learning';

export interface AdaptiveRecommendation {
  id: string;
  skillKey: keyof SkillProfile;
  skillLabelEs: string;
  scorePct: number;
  titleEs: string;
  reasonEs: string;
  actionLabelEs: string;
  kind: 'lesson' | 'coach' | 'srs';
  customLesson?: Lesson;
}

const SKILL_NAMES_ES: Record<keyof SkillProfile, string> = {
  listening: 'Comprensión auditiva',
  reading: 'Comprensión lectora',
  grammar: 'Gramática aplicada',
  technicalVocab: 'Vocabulario técnico HVAC',
  pronunciation: 'Pronunciación',
  conversation: 'Conversación laboral',
  technicalExplanation: 'Explicación técnica',
};

export function buildPersonalizedRecommendations(
  progress: UserProgress
): AdaptiveRecommendation[] {
  const allExercises = getAllExercises();
  const sortedSkills = (Object.entries(progress.skills) as Array<
    [keyof SkillProfile, number]
  >).sort((a, b) => a[1] - b[1]);

  const recs: AdaptiveRecommendation[] = [];

  // 1. Weakest skill targeted custom lesson
  const [weakestKey, weakestVal] = sortedSkills[0];
  const weakSkillPool = allExercises.filter(
    (ex) =>
      ex.skillFocus === weakestKey ||
      (weakestKey === 'technicalExplanation' && ex.type === 'complete_conversation') ||
      (weakestKey === 'reading' && (ex.type === 'spot_error' || ex.type === 'fill_blank'))
  );
  const weakRetryPool = allExercises.filter((ex) =>
    progress.weakExerciseIds.includes(ex.id)
  );
  const combinedPool: Exercise[] = [];
  for (const item of [...weakRetryPool, ...weakSkillPool, ...allExercises]) {
    if (!combinedPool.some((x) => x.id === item.id)) {
      combinedPool.push(item);
    }
    if (combinedPool.length >= 4) break;
  }

  recs.push({
    id: `rec-skill-${weakestKey}`,
    skillKey: weakestKey,
    skillLabelEs: SKILL_NAMES_ES[weakestKey],
    scorePct: weakestVal,
    titleEs: `Práctica enfocada: ${SKILL_NAMES_ES[weakestKey]}`,
    reasonEs:
      progress.weakExerciseIds.length > 0
        ? `Incluye ${Math.min(4, progress.weakExerciseIds.length)} ejercicios que fallaste antes y práctica de ${SKILL_NAMES_ES[weakestKey].toLowerCase()}.`
        : `Es tu área con mayor oportunidad de mejora (${weakestVal}%). Refuérzala con 4 ejercicios dirigidos.`,
    actionLabelEs: 'Practicar ahora (+20 XP)',
    kind: 'lesson',
    customLesson: {
      id: `adaptive-${weakestKey}`,
      unitId: 'adaptive',
      number: 'Adaptativo',
      titleEs: `Refuerzo de ${SKILL_NAMES_ES[weakestKey]}`,
      titleEn: 'Personalized Weakness Drill',
      focusEs: 'Ejercicios elegidos automáticamente según tus resultados reales',
      xpReward: 20,
      exercises: combinedPool,
    },
  });

  // 2. Spoken / conversation or recent mistakes drill
  const secondWeak = sortedSkills[1];
  if (progress.mistakeHistory.length > 0) {
    const latest = progress.mistakeHistory[0];
    recs.push({
      id: 'rec-mistakes-speaking',
      skillKey: 'pronunciation',
      skillLabelEs: 'Corrección oral',
      scorePct: progress.skills.pronunciation,
      titleEs: 'Corrige tu último error en voz alta',
      reasonEs: `En lugar de "${latest.whatYouSaid.slice(0, 42)}${
        latest.whatYouSaid.length > 42 ? '...' : ''
      }", practica decir la forma natural en EE. UU.`,
      actionLabelEs: 'Practicar frase (+15 XP)',
      kind: 'lesson',
      customLesson: {
        id: `mistake-rec-${Date.now()}`,
        unitId: 'mistake-drill',
        number: 'Personal',
        titleEs: 'Corrección Personalizada',
        titleEn: 'Targeted Mistake Recovery',
        focusEs: latest.explanationEs,
        xpReward: 15,
        exercises: [
          {
            id: `mrec-speak-${latest.id}`,
            type: 'speaking',
            skillFocus: 'pronunciation',
            promptEs: 'Pronuncia la versión correcta recomendada para tu trabajo:',
            targetEn: latest.correctedEn,
            audioText: latest.correctedEn,
            correctAnswer: latest.correctedEn,
            tipEs: latest.explanationEs,
          },
          ...combinedPool.slice(0, 2),
        ],
      },
    });
  } else {
    recs.push({
      id: `rec-coach-${secondWeak[0]}`,
      skillKey: secondWeak[0],
      skillLabelEs: SKILL_NAMES_ES[secondWeak[0]],
      scorePct: secondWeak[1],
      titleEs: 'Simulación guiada con Gerente EE. UU.',
      reasonEs: `Practica explicar avances de proceso y sub-ensambles 3D adaptados a tu nivel MCER ${progress.cefrLevel}.`,
      actionLabelEs: 'Abrir Coach IA',
      kind: 'coach',
    });
  }

  // 3. Vocabulary lapses or SRS reinforcement
  const lapsedCount = Object.values(progress.srsCards).filter((c) => c.lapses > 0).length;
  recs.push({
    id: 'rec-srs-terms',
    skillKey: 'technicalVocab',
    skillLabelEs: 'Vocabulario técnico HVAC',
    scorePct: progress.skills.technicalVocab,
    titleEs:
      lapsedCount > 0
        ? `Reforzar ${lapsedCount} términos técnicos con olvidos`
        : 'Consolidar vocabulario HVAC en memoria SM-2',
    reasonEs:
      lapsedCount > 0
        ? 'El algoritmo SM-2 detectó términos técnicos que olvidaste y los colocó primero en tu mazo.'
        : `Llevas ${progress.masteredTermIds.length}/36 términos dominados. Repasa tarjetas breves para fijarlos.`,
    actionLabelEs: 'Ir a Repaso SRS',
    kind: 'srs',
  });

  return recs;
}
