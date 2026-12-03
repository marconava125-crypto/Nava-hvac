import {
  CefrLevel,
  CefrSnapshot,
  DailyPlanBlocks,
  MistakeEntry,
  SkillProfile,
  SrsCardState,
  UserProgress,
} from '../types/learning';

const STORAGE_KEY = 'hvac_english_pro_v2';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T12:00:00`);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeSkillAverage(skills: SkillProfile): number {
  const vals = Object.values(skills);
  if (vals.length === 0) return 50;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function appendCefrSnapshot(
  history: CefrSnapshot[],
  cefrLevel: CefrLevel,
  skills: SkillProfile,
  labelEs: string
): CefrSnapshot[] {
  const today = getTodayIso();
  const overallAvgPct = computeSkillAverage(skills);
  const nextItem: CefrSnapshot = {
    dateIso: today,
    cefrLevel,
    overallAvgPct,
    labelEs,
  };
  const last = history[history.length - 1];
  if (last && last.dateIso === today && last.cefrLevel === cefrLevel) {
    return [...history.slice(0, -1), nextItem];
  }
  return [...history, nextItem].slice(-12);
}

export const DEFAULT_SKILLS: SkillProfile = {
  listening: 52,
  reading: 58,
  grammar: 50,
  technicalVocab: 55,
  pronunciation: 48,
  conversation: 45,
  technicalExplanation: 50,
};

export const EMPTY_DAILY_PLAN: DailyPlanBlocks = {
  vocab5m: false,
  grammar5m: false,
  conversation10m: false,
  listening5m: false,
  evaluation5m: false,
};

export const DEFAULT_PROGRESS: UserProgress = {
  displayName: '',
  xp: 0,
  dailyXp: 0,
  dailyGoal: 60,
  streakDays: 1,
  lastActiveDate: getTodayIso(),
  hearts: 5,
  maxHearts: 5,
  cefrLevel: 'B1',
  diagnosticCompleted: false,
  skills: { ...DEFAULT_SKILLS },
  cefrHistory: [
    {
      dateIso: getTodayIso(),
      cefrLevel: 'B1',
      overallAvgPct: computeSkillAverage(DEFAULT_SKILLS),
      labelEs: 'Inicio de ruta',
    },
  ],
  completedLessonIds: [],
  masteredLessonIds: [],
  lessonScores: {},
  masteredTermIds: [],
  weakExerciseIds: [],
  srsCards: {},
  mistakeHistory: [],
  studyMinutesTotal: 0,
  weeklyXp: {},
  dailyPlanDate: getTodayIso(),
  dailyPlanBlocks: { ...EMPTY_DAILY_PLAN },
  soundEffectsEnabled: true,
  theme: 'dark',
  dailyChallengesDate: getTodayIso(),
  claimedChallengeIds: [],
};

export function sanitizeProgress(parsed: Partial<UserProgress>): UserProgress {
  const today = getTodayIso();

  let dailyXp = parsed.dailyXp ?? 0;
  let streakDays = parsed.streakDays ?? 1;
  let dailyPlanBlocks = parsed.dailyPlanBlocks ?? { ...EMPTY_DAILY_PLAN };
  let claimedChallengeIds = Array.isArray(parsed.claimedChallengeIds)
    ? parsed.claimedChallengeIds
    : [];

  if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
    dailyXp = 0;
    const last = new Date(parsed.lastActiveDate);
    const curr = new Date(today);
    const diffDays = Math.round(
      (curr.getTime() - last.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays > 1) {
      streakDays = 1;
    } else if (diffDays === 1 && (parsed.dailyXp ?? 0) > 0) {
      streakDays = (parsed.streakDays ?? 1) + 1;
    }
  }

  if (parsed.dailyPlanDate !== today) {
    dailyPlanBlocks = { ...EMPTY_DAILY_PLAN };
  }
  if (parsed.dailyChallengesDate !== today) {
    claimedChallengeIds = [];
  }

  const mergedSkills: SkillProfile = {
    ...DEFAULT_SKILLS,
    ...(parsed.skills ?? {}),
  };
  const mergedCefr = parsed.cefrLevel ?? 'B1';
  const cefrHistory =
    Array.isArray(parsed.cefrHistory) && parsed.cefrHistory.length > 0
      ? parsed.cefrHistory
      : [
          {
            dateIso: parsed.lastActiveDate || today,
            cefrLevel: mergedCefr,
            overallAvgPct: computeSkillAverage(mergedSkills),
            labelEs: parsed.diagnosticCompleted ? 'Diagnóstico MCER' : 'Inicio de ruta',
          },
        ];

  return {
    ...DEFAULT_PROGRESS,
    ...parsed,
    displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
    dailyXp,
    streakDays,
    lastActiveDate: today,
    dailyPlanDate: today,
    dailyPlanBlocks,
    dailyChallengesDate: today,
    claimedChallengeIds,
    theme: parsed.theme === 'light' ? 'light' : 'dark',
    skills: mergedSkills,
    cefrHistory,
    completedLessonIds: Array.isArray(parsed.completedLessonIds)
      ? parsed.completedLessonIds
      : [],
    masteredLessonIds: Array.isArray(parsed.masteredLessonIds)
      ? parsed.masteredLessonIds
      : [],
    lessonScores: parsed.lessonScores ?? {},
    masteredTermIds: Array.isArray(parsed.masteredTermIds)
      ? parsed.masteredTermIds
      : [],
    weakExerciseIds: Array.isArray(parsed.weakExerciseIds)
      ? parsed.weakExerciseIds
      : [],
    srsCards: parsed.srsCards ?? {},
    mistakeHistory: Array.isArray(parsed.mistakeHistory)
      ? parsed.mistakeHistory
      : [],
    weeklyXp: parsed.weeklyXp ?? {},
  };
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return sanitizeProgress(parsed);
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLinkedSpreadsheetId(uid: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    return window.localStorage.getItem(`${STORAGE_KEY}_sheet_${uid}`);
  } catch {
    return null;
  }
}

export function saveLinkedSpreadsheetId(uid: string, spreadsheetId: string | null): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${STORAGE_KEY}_sheet_${uid}`;
    if (spreadsheetId) {
      window.localStorage.setItem(key, spreadsheetId);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgressStorage(): UserProgress {
  const today = getTodayIso();
  const fresh: UserProgress = {
    ...DEFAULT_PROGRESS,
    skills: { ...DEFAULT_SKILLS },
    cefrHistory: [
      {
        dateIso: today,
        cefrLevel: 'B1',
        overallAvgPct: computeSkillAverage(DEFAULT_SKILLS),
        labelEs: 'Inicio de ruta',
      },
    ],
    dailyPlanBlocks: { ...EMPTY_DAILY_PLAN },
    lastActiveDate: today,
    dailyPlanDate: today,
    dailyChallengesDate: today,
    claimedChallengeIds: [],
  };
  saveProgress(fresh);
  return fresh;
}

// SM-2 Spaced Repetition Scheduler
export function scheduleSrsCard(
  existing: SrsCardState | undefined,
  termId: string,
  quality: 'forgot' | 'hard' | 'good' | 'easy'
): SrsCardState {
  const today = getTodayIso();
  const prev: SrsCardState = existing ?? {
    termId,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
    nextReviewDate: today,
  };

  if (quality === 'forgot') {
    return {
      termId,
      intervalDays: 0,
      easeFactor: Math.max(1.3, prev.easeFactor - 0.2),
      repetitions: 0,
      lapses: prev.lapses + 1,
      nextReviewDate: today,
    };
  }

  let nextInterval = 1;
  const nextReps = prev.repetitions + 1;
  let nextEase = prev.easeFactor;

  if (quality === 'hard') {
    nextInterval = prev.intervalDays <= 1 ? 1 : Math.round(prev.intervalDays * 1.2);
    nextEase = Math.max(1.3, prev.easeFactor - 0.14);
  } else if (quality === 'good') {
    if (prev.repetitions === 0) nextInterval = 1;
    else if (prev.repetitions === 1) nextInterval = 3;
    else nextInterval = Math.round(prev.intervalDays * prev.easeFactor);
  } else if (quality === 'easy') {
    if (prev.repetitions === 0) nextInterval = 3;
    else if (prev.repetitions === 1) nextInterval = 6;
    else nextInterval = Math.round(prev.intervalDays * prev.easeFactor * 1.3);
    nextEase = prev.easeFactor + 0.1;
  }

  return {
    termId,
    intervalDays: nextInterval,
    easeFactor: Number(nextEase.toFixed(2)),
    repetitions: nextReps,
    lapses: prev.lapses,
    nextReviewDate: addDaysIso(today, nextInterval),
  };
}

export function appendMistake(
  history: MistakeEntry[],
  entry: Omit<MistakeEntry, 'id' | 'dateIso'>
): MistakeEntry[] {
  const next: MistakeEntry = {
    ...entry,
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dateIso: getTodayIso(),
  };
  const filtered = history.filter(
    (h) =>
      !(
        h.whatYouSaid.toLowerCase() === next.whatYouSaid.toLowerCase() &&
        h.correctedEn.toLowerCase() === next.correctedEn.toLowerCase()
      )
  );
  return [next, ...filtered].slice(0, 50);
}
