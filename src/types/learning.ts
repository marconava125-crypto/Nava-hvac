export type ExerciseType =
  | 'multiple_choice'
  | 'word_bank'
  | 'listening'
  | 'fill_blank'
  | 'match_pairs'
  | 'speaking'
  | 'image_match'
  | 'complete_conversation'
  | 'spot_error';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type HvacVisualKey =
  | 'compressor'
  | 'condenser'
  | 'brazing'
  | 'piping_3d'
  | 'electrical_box'
  | 'manifold_gauge'
  | 'evaporator'
  | 'torque_wrench';

export interface MatchPair {
  id: string;
  en: string;
  es: string;
}

export interface ImageMatchItem {
  id: string;
  en: string;
  es: string;
  visualKey: HvacVisualKey;
  termId?: string;
}

export interface ConversationLine {
  speaker: string;
  textEn: string;
  textEs?: string;
}

export interface ErrorSegment {
  id: string;
  text: string;
  isError?: boolean;
}

export interface Exercise {
  id: string;
  type: ExerciseType;
  skillFocus?: keyof SkillProfile;
  promptEs: string;
  targetEn?: string;
  phonetic?: string;
  sentenceWithBlank?: string;
  audioText?: string;
  options?: string[];
  wordBank?: string[];
  correctAnswer: string;
  correctTokens?: string[];
  pairs?: MatchPair[];
  imageItems?: ImageMatchItem[];
  dialogueTurns?: ConversationLine[];
  errorSegments?: ErrorSegment[];
  correctedSentenceEn?: string;
  relatedTermIds?: string[];
  tipEs: string;
}

export interface GlossaryItem {
  id: string;
  unitId: string;
  en: string;
  es: string;
  phonetic: string;
  hvacExampleEn: string;
  workplaceDialogueEn: string;
  synonyms: string[];
  register: 'Técnico' | 'Manufactura' | 'Empresarial';
  category: string;
}

export interface Lesson {
  id: string;
  unitId: string;
  number: string;
  titleEs: string;
  titleEn: string;
  focusEs: string;
  minCefr?: CefrLevel;
  xpReward: number;
  exercises: Exercise[];
}

export interface Unit {
  id: string;
  order: number;
  titleEs: string;
  titleEn: string;
  descriptionEs: string;
  imageUrl: string;
  accentHex: string;
  lessons: Lesson[];
}

export interface SkillProfile {
  listening: number;
  reading: number;
  grammar: number;
  technicalVocab: number;
  pronunciation: number;
  conversation: number;
  technicalExplanation: number;
}

export interface CefrSnapshot {
  dateIso: string;
  cefrLevel: CefrLevel;
  overallAvgPct: number;
  labelEs: string;
}

export interface SrsCardState {
  termId: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  nextReviewDate: string;
}

export interface MistakeEntry {
  id: string;
  dateIso: string;
  source: 'Lección' | 'Charla IA' | 'Pronunciación';
  whatYouSaid: string;
  correctedEn: string;
  explanationEs: string;
}

export interface DailyPlanBlocks {
  vocab5m: boolean;
  grammar5m: boolean;
  conversation10m: boolean;
  listening5m: boolean;
  evaluation5m: boolean;
}

export type ThemeMode = 'light' | 'dark';

export interface UserProgress {
  displayName?: string;
  xp: number;
  dailyXp: number;
  dailyGoal: number;
  streakDays: number;
  lastActiveDate: string;
  hearts: number;
  maxHearts: number;
  cefrLevel: CefrLevel;
  diagnosticCompleted: boolean;
  skills: SkillProfile;
  cefrHistory: CefrSnapshot[];
  completedLessonIds: string[];
  masteredLessonIds: string[];
  lessonScores: Record<string, number>;
  masteredTermIds: string[];
  weakExerciseIds: string[];
  srsCards: Record<string, SrsCardState>;
  mistakeHistory: MistakeEntry[];
  studyMinutesTotal: number;
  weeklyXp: Record<string, number>;
  dailyPlanDate: string;
  dailyPlanBlocks: DailyPlanBlocks;
  soundEffectsEnabled: boolean;
  theme: ThemeMode;
  dailyChallengesDate: string;
  claimedChallengeIds: string[];
}

export type AppView = 'home' | 'progress' | 'achievements' | 'coach' | 'profile';
export type ProfileSubTab = 'overview' | 'srs' | 'tools';
