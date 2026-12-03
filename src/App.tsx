/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileSpreadsheet } from 'lucide-react';
import { AchievementsView } from './components/AchievementsView';
import { AiSpeakingCoachView } from './components/AiSpeakingCoachView';
import { DiagnosticModal } from './components/DiagnosticModal';
import {
  GoogleSheetsSyncModal,
  SyncConfirmAction,
} from './components/GoogleSheetsSyncModal';
import { LearningPathView } from './components/LearningPathView';
import { LessonOverviewModal } from './components/LessonOverviewModal';
import {
  LessonCompletionPayload,
  LessonPlayerModal,
} from './components/LessonPlayerModal';
import { LoginScreen } from './components/LoginScreen';
import { ProfileView } from './components/ProfileView';
import { ProgressView } from './components/ProgressView';
import { ProToolTab } from './components/ProToolsView';
import { TopBar } from './components/TopBar';
import { WorkspaceStatsBar } from './components/WorkspaceStatsBar';
import {
  XpCelebrationEvent,
  XpCelebrationToast,
} from './components/XpCelebrationToast';
import {
  getAllExercises,
  getAllLessons,
  UNITS,
} from './data/curriculum';
import {
  AppView,
  CefrLevel,
  DailyPlanBlocks,
  Lesson,
  MistakeEntry,
  ProfileSubTab,
  SkillProfile,
  Unit,
  UserProgress,
} from './types/learning';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './utils/googleAuth';
import {
  createProgressSpreadsheet,
  findProgressSpreadsheet,
  GoogleUserSummary,
  parseSpreadsheetId,
  readProgressFromSpreadsheet,
  saveProgressToSpreadsheet,
  SpreadsheetInfo,
  WorkspaceAuthError,
} from './utils/googleSheetsProgress';
import { AdaptiveRecommendation } from './utils/recommendations';
import {
  appendCefrSnapshot,
  appendMistake,
  getTodayIso,
  loadLinkedSpreadsheetId,
  loadProgress,
  resetProgressStorage,
  saveLinkedSpreadsheetId,
  saveProgress,
  scheduleSrsCard,
} from './utils/storage';

interface ActiveLessonState {
  lesson: Lesson;
  isRecovery: boolean;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [profileTab, setProfileTab] = useState<ProfileSubTab>('overview');
  const [toolsTab, setToolsTab] = useState<ProToolTab>('email');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [inspectingUnit, setInspectingUnit] = useState<Unit | null>(null);
  const [activeLesson, setActiveLesson] = useState<ActiveLessonState | null>(null);
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [xpToast, setXpToast] = useState<XpCelebrationEvent | null>(null);
  const xpTimerRef = useRef<number | null>(null);
  const completedRunKeyRef = useRef<string | null>(null);

  // Google Auth & Google Sheets Progress State
  const [needsAuth, setNeedsAuth] = useState(true);
  const [localOnlyMode, setLocalOnlyMode] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<GoogleUserSummary | null>(null);
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetInfo | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false);
  const [lastEventLabel, setLastEventLabel] = useState('Actualización de progreso');
  const [pendingSyncModal, setPendingSyncModal] = useState<SyncConfirmAction | null>(
    null
  );
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [syncModalError, setSyncModalError] = useState<string | null>(null);
  const [sheetsStatusMessage, setSheetsStatusMessage] = useState<string | null>(null);

  const triggerXpCelebration = (amount: number, reasonEs: string) => {
    if (amount <= 0) return;
    if (xpTimerRef.current) window.clearTimeout(xpTimerRef.current);
    setXpToast({ id: Date.now(), amount, reasonEs });
    xpTimerRef.current = window.setTimeout(() => {
      setXpToast(null);
    }, 2800);
  };

  useEffect(() => {
    return () => {
      if (xpTimerRef.current) window.clearTimeout(xpTimerRef.current);
    };
  }, []);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', progress.theme === 'dark');
  }, [progress.theme]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser({
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        });
        setNeedsAuth(false);
      },
      (user) => {
        if (user) {
          setGoogleUser({
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
          });
        } else {
          setGoogleUser(null);
          setSpreadsheet(null);
          setLastSyncedAt(null);
        }
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const markUnsynced = (eventLabel: string) => {
    setHasUnsyncedChanges(true);
    setLastEventLabel(eventLabel);
    setSheetsStatusMessage(null);
  };

  const handleWorkspaceAuthExpired = (msg: string) => {
    clearAccessToken();
    setPendingSyncModal(null);
    setLocalOnlyMode(false);
    setNeedsAuth(true);
    setAuthError(msg);
  };

  const discoverAndLoadSpreadsheet = async (
    accessToken: string,
    userSummary: GoogleUserSummary
  ) => {
    try {
      const savedId = loadLinkedSpreadsheetId(userSummary.uid);
      let foundInfo: SpreadsheetInfo | null = null;

      if (savedId) {
        try {
          const result = await readProgressFromSpreadsheet(accessToken, savedId);
          foundInfo = result.spreadsheet;
          setSpreadsheet(result.spreadsheet);
          if (result.lastSyncedAt) setLastSyncedAt(result.lastSyncedAt);

          if (result.progress) {
            const localIsFresh =
              progress.xp === 0 &&
              !progress.diagnosticCompleted &&
              progress.completedLessonIds.length === 0;
            if (localIsFresh) {
              setProgress(result.progress);
              setHasUnsyncedChanges(false);
              setSheetsStatusMessage('Progreso cargado desde tu Google Sheet.');
            } else if (
              result.progress.xp !== progress.xp ||
              result.progress.masteredLessonIds.length !==
                progress.masteredLessonIds.length
            ) {
              setPendingSyncModal({
                kind: 'restore',
                spreadsheet: result.spreadsheet,
                cloudProgress: result.progress,
                lastSyncedAt: result.lastSyncedAt,
              });
            } else {
              setHasUnsyncedChanges(false);
            }
          } else {
            setHasUnsyncedChanges(true);
            setPendingSyncModal({
              kind: 'update',
              spreadsheet: result.spreadsheet,
              eventLabel: 'Sincronización inicial',
            });
          }
          return;
        } catch {
          saveLinkedSpreadsheetId(userSummary.uid, null);
        }
      }

      foundInfo = await findProgressSpreadsheet(accessToken);
      if (foundInfo) {
        saveLinkedSpreadsheetId(userSummary.uid, foundInfo.spreadsheetId);
        const result = await readProgressFromSpreadsheet(
          accessToken,
          foundInfo.spreadsheetId
        );
        setSpreadsheet(result.spreadsheet);
        if (result.lastSyncedAt) setLastSyncedAt(result.lastSyncedAt);

        if (result.progress) {
          const localIsFresh =
            progress.xp === 0 &&
            !progress.diagnosticCompleted &&
            progress.completedLessonIds.length === 0;
          if (localIsFresh) {
            setProgress(result.progress);
            setHasUnsyncedChanges(false);
            setSheetsStatusMessage('Progreso cargado desde tu Google Sheet.');
          } else if (
            result.progress.xp !== progress.xp ||
            result.progress.masteredLessonIds.length !==
              progress.masteredLessonIds.length
          ) {
            setPendingSyncModal({
              kind: 'restore',
              spreadsheet: result.spreadsheet,
              cloudProgress: result.progress,
              lastSyncedAt: result.lastSyncedAt,
            });
          } else {
            setHasUnsyncedChanges(false);
          }
        } else {
          setHasUnsyncedChanges(true);
          setPendingSyncModal({
            kind: 'update',
            spreadsheet: result.spreadsheet,
            eventLabel: 'Sincronización inicial',
          });
        }
      } else {
        setSpreadsheet(null);
        setHasUnsyncedChanges(true);
        setPendingSyncModal({
          kind: 'create',
          eventLabel: 'Creación inicial de hoja',
        });
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleWorkspaceAuthExpired(err.message);
      } else {
        setSheetsStatusMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo consultar Google Sheets.'
        );
      }
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await googleSignIn();
      const summary: GoogleUserSummary = {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
      };
      setGoogleUser(summary);
      setNeedsAuth(false);
      setLocalOnlyMode(false);
      if (!progress.displayName?.trim() && summary.displayName) {
        setProgress((prev) =>
          prev.displayName?.trim()
            ? prev
            : { ...prev, displayName: summary.displayName ?? '' }
        );
      }
      await discoverAndLoadSpreadsheet(accessToken, summary);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg.includes('popup-closed-by-user')) {
        setAuthError(
          'Cerraste la ventana de Google antes de completar el inicio de sesión.'
        );
      } else if (rawMsg.includes('popup-blocked')) {
        setAuthError(
          'El navegador bloqueó la ventana emergente de Google. Permite los popups para este sitio e intenta de nuevo.'
        );
      } else {
        setAuthError(
          rawMsg || 'No se pudo iniciar sesión con Google. Intenta de nuevo.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setSpreadsheet(null);
    setLastSyncedAt(null);
    setHasUnsyncedChanges(false);
    setPendingSyncModal(null);
    setLocalOnlyMode(false);
    setNeedsAuth(true);
    setAuthError(null);
    setActiveView('home');
  };

  const handleOpenSyncDialog = () => {
    const token = getAccessToken();
    if (!token || !googleUser) {
      setLocalOnlyMode(false);
      setNeedsAuth(true);
      setAuthError('Inicia sesión con Google para guardar en Google Sheets.');
      return;
    }
    setSyncModalError(null);
    if (spreadsheet) {
      setPendingSyncModal({
        kind: 'update',
        spreadsheet,
        eventLabel: lastEventLabel,
      });
    } else {
      setPendingSyncModal({
        kind: 'create',
        eventLabel: lastEventLabel,
      });
    }
  };

  const handleRequestCreateNewSheet = () => {
    const token = getAccessToken();
    if (!token || !googleUser) {
      setLocalOnlyMode(false);
      setNeedsAuth(true);
      return;
    }
    setSyncModalError(null);
    setPendingSyncModal({
      kind: 'create',
      eventLabel: 'Nueva hoja de progreso',
    });
  };

  const handleLoadFromSheets = async () => {
    const token = getAccessToken();
    if (!token || !googleUser || !spreadsheet) {
      setLocalOnlyMode(false);
      setNeedsAuth(true);
      return;
    }
    try {
      const result = await readProgressFromSpreadsheet(
        token,
        spreadsheet.spreadsheetId
      );
      if (!result.progress) {
        setSheetsStatusMessage(
          'La hoja conectada aún no tiene un respaldo en la pestaña Estado_App.'
        );
        return;
      }
      setSyncModalError(null);
      setPendingSyncModal({
        kind: 'restore',
        spreadsheet: result.spreadsheet,
        cloudProgress: result.progress,
        lastSyncedAt: result.lastSyncedAt,
      });
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleWorkspaceAuthExpired(err.message);
      } else {
        setSheetsStatusMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo leer tu Google Sheet.'
        );
      }
    }
  };

  const handleLinkSpreadsheetByInput = async (urlOrId: string) => {
    const token = getAccessToken();
    if (!token || !googleUser) {
      setLocalOnlyMode(false);
      setNeedsAuth(true);
      throw new Error('Tu sesión de Google expiró.');
    }
    const parsedId = parseSpreadsheetId(urlOrId);
    if (!parsedId) {
      throw new Error(
        'Ingresa un enlace válido de Google Sheets o el ID de la hoja.'
      );
    }

    try {
      const result = await readProgressFromSpreadsheet(token, parsedId);
      setSpreadsheet(result.spreadsheet);
      saveLinkedSpreadsheetId(googleUser.uid, result.spreadsheet.spreadsheetId);
      if (result.lastSyncedAt) setLastSyncedAt(result.lastSyncedAt);

      if (result.progress) {
        setSyncModalError(null);
        setPendingSyncModal({
          kind: 'restore',
          spreadsheet: result.spreadsheet,
          cloudProgress: result.progress,
          lastSyncedAt: result.lastSyncedAt,
        });
      } else {
        setHasUnsyncedChanges(true);
        setSheetsStatusMessage(
          `Hoja "${result.spreadsheet.title}" vinculada. Haz clic en Guardar progreso para enviar tus datos.`
        );
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleWorkspaceAuthExpired(err.message);
      }
      throw err;
    }
  };

  const handleConfirmSyncModal = async () => {
    if (!pendingSyncModal || !googleUser) return;

    if (pendingSyncModal.kind === 'restore') {
      setProgress(pendingSyncModal.cloudProgress);
      if (pendingSyncModal.lastSyncedAt) {
        setLastSyncedAt(pendingSyncModal.lastSyncedAt);
      }
      setHasUnsyncedChanges(false);
      setPendingSyncModal(null);
      setSheetsStatusMessage('Progreso restaurado desde Google Sheets.');
      return;
    }

    const token = getAccessToken();
    if (!token) {
      handleWorkspaceAuthExpired(
        'Tu sesión de Google expiró. Vuelve a iniciar sesión para guardar.'
      );
      return;
    }

    setIsSyncingSheets(true);
    setSyncModalError(null);
    try {
      if (pendingSyncModal.kind === 'create') {
        const res = await createProgressSpreadsheet(
          token,
          googleUser,
          progress,
          pendingSyncModal.eventLabel
        );
        setSpreadsheet(res.spreadsheet);
        saveLinkedSpreadsheetId(googleUser.uid, res.spreadsheet.spreadsheetId);
        setLastSyncedAt(res.syncedAt);
      } else {
        const res = await saveProgressToSpreadsheet(
          token,
          pendingSyncModal.spreadsheet.spreadsheetId,
          googleUser,
          progress,
          pendingSyncModal.eventLabel
        );
        setSpreadsheet(res.spreadsheet);
        setLastSyncedAt(res.syncedAt);
      }
      setHasUnsyncedChanges(false);
      setPendingSyncModal(null);
      setSheetsStatusMessage('Progreso guardado correctamente en Google Sheets.');
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleWorkspaceAuthExpired(err.message);
      } else {
        setSyncModalError(
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el progreso en Google Sheets.'
        );
      }
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const allLessons = useMemo(() => getAllLessons(), []);
  const allExercises = useMemo(() => getAllExercises(), []);

  const nextLesson = useMemo(() => {
    const firstPending = allLessons.find(
      (l) => !progress.masteredLessonIds.includes(l.id)
    );
    return firstPending ?? allLessons[0];
  }, [allLessons, progress.masteredLessonIds]);

  const startLesson = (lesson: Lesson, isRecovery = false) => {
    completedRunKeyRef.current = null;
    setInspectingUnit(null);
    setActiveLesson({ lesson, isRecovery });
  };

  const openSrsInProfile = () => {
    setProfileTab('srs');
    setActiveView('profile');
  };

  const openToolsInProfile = (tab: ProToolTab) => {
    setToolsTab(tab);
    setProfileTab('tools');
    setActiveView('profile');
  };

  const startRecoveryDrill = () => {
    const pool =
      progress.weakExerciseIds.length >= 3
        ? allExercises
            .filter((ex) => progress.weakExerciseIds.includes(ex.id))
            .slice(0, 3)
        : allExercises.slice(0, 3);

    startLesson(
      {
        id: 'recovery-drill',
        unitId: 'recovery',
        number: 'Recuperación',
        titleEs: 'Repaso rápido para recuperar vidas',
        titleEn: 'Heart Recovery Drill',
        focusEs: 'Completa 3 preguntas para recuperar +3 vidas',
        xpReward: 10,
        exercises: pool,
      },
      true
    );
  };

  const launchAdaptiveEval = () => {
    const weakPool = allExercises.filter((ex) =>
      progress.weakExerciseIds.includes(ex.id)
    );
    const pool = (weakPool.length >= 3 ? weakPool : allExercises.slice(0, 5)).slice(0, 5);
    startLesson({
      id: 'adaptive-eval-5m',
      unitId: 'adaptive',
      number: 'Evaluación',
      titleEs: 'Mini-Evaluación Adaptativa (5 min)',
      titleEn: 'Adaptive Skill Check',
      focusEs: 'Refuerza tus errores y puntos débiles HVAC',
      xpReward: 20,
      exercises: pool,
    });
  };

  const handleLaunchRecommendation = (rec: AdaptiveRecommendation) => {
    if (rec.kind === 'lesson' && rec.customLesson) {
      startLesson(rec.customLesson);
    } else if (rec.kind === 'coach') {
      setActiveView('coach');
    } else if (rec.kind === 'srs') {
      openSrsInProfile();
    }
  };

  const handleLoseHeart = () => {
    setProgress((prev) => ({
      ...prev,
      hearts: Math.max(0, prev.hearts - 1),
    }));
  };

  const handleEarnXp = (
    amount: number,
    minutes = 0,
    reasonEs = 'Práctica completada'
  ) => {
    const today = getTodayIso();
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + amount,
      dailyXp: prev.dailyXp + amount,
      studyMinutesTotal: prev.studyMinutesTotal + minutes,
      weeklyXp: {
        ...prev.weeklyXp,
        [today]: (prev.weeklyXp[today] ?? prev.dailyXp) + amount,
      },
    }));
    if (amount >= 4) {
      triggerXpCelebration(amount, reasonEs);
    }
    markUnsynced(reasonEs);
  };

  const handleClaimChallenge = (challengeId: string, xpBonus: number) => {
    if (progress.claimedChallengeIds.includes(challengeId)) return;
    const today = getTodayIso();
    setProgress((prev) => {
      if (prev.claimedChallengeIds.includes(challengeId)) {
        return prev;
      }
      return {
        ...prev,
        claimedChallengeIds: [...prev.claimedChallengeIds, challengeId],
        xp: prev.xp + xpBonus,
        dailyXp: prev.dailyXp + xpBonus,
        weeklyXp: {
          ...prev.weeklyXp,
          [today]: (prev.weeklyXp[today] ?? prev.dailyXp) + xpBonus,
        },
      };
    });
    triggerXpCelebration(xpBonus, '¡Desafío diario reclamado!');
    markUnsynced('Desafío diario completado');
  };

  const handleCompleteDailyBlock = (block: keyof DailyPlanBlocks) => {
    setProgress((prev) => ({
      ...prev,
      dailyPlanBlocks: {
        ...prev.dailyPlanBlocks,
        [block]: true,
      },
    }));
  };

  const handleRecordMistake = (entry: Omit<MistakeEntry, 'id' | 'dateIso'>) => {
    setProgress((prev) => ({
      ...prev,
      mistakeHistory: appendMistake(prev.mistakeHistory, entry),
    }));
  };

  const handleCompleteLesson = (payload: LessonCompletionPayload) => {
    if (!activeLesson) return;
    const runKey = `${activeLesson.lesson.id}:${activeLesson.isRecovery}`;
    if (completedRunKeyRef.current === runKey) return;
    completedRunKeyRef.current = runKey;

    const today = getTodayIso();
    const lessonId = activeLesson.lesson.id;
    const isCurriculumLesson = allLessons.some((l) => l.id === lessonId);
    const runExerciseIds = activeLesson.lesson.exercises.map((e) => e.id);
    const passedMastery = payload.accuracyPct >= 80;

    setProgress((prev) => {
      const nextCompleted =
        isCurriculumLesson && !prev.completedLessonIds.includes(lessonId)
          ? [...prev.completedLessonIds, lessonId]
          : prev.completedLessonIds;

      const nextMastered =
        isCurriculumLesson &&
        passedMastery &&
        !prev.masteredLessonIds.includes(lessonId)
          ? [...prev.masteredLessonIds, lessonId]
          : prev.masteredLessonIds;

      const prevBest = prev.lessonScores[lessonId] ?? 0;
      const nextLessonScores = isCurriculumLesson
        ? { ...prev.lessonScores, [lessonId]: Math.max(prevBest, payload.accuracyPct) }
        : prev.lessonScores;

      const updatedWeak = Array.from(
        new Set([
          ...prev.weakExerciseIds.filter(
            (id) => !runExerciseIds.includes(id) || payload.weakIds.includes(id)
          ),
          ...payload.weakIds,
        ])
      );

      const nextHearts = activeLesson.isRecovery
        ? Math.min(prev.maxHearts, prev.hearts + 3)
        : prev.hearts;

      const nextSkills: SkillProfile = { ...prev.skills };
      (Object.keys(payload.skillDeltas) as Array<keyof SkillProfile>).forEach(
        (key) => {
          const delta = payload.skillDeltas[key] ?? 0;
          nextSkills[key] = Math.max(15, Math.min(100, nextSkills[key] + delta));
        }
      );

      let nextMistakes = prev.mistakeHistory;
      for (const m of payload.newMistakes) {
        nextMistakes = appendMistake(nextMistakes, m);
      }

      const nextDailyBlocks = { ...prev.dailyPlanBlocks };
      if (activeLesson.lesson.unitId === 'unit-fundamentals') {
        nextDailyBlocks.grammar5m = true;
      }
      if (lessonId === 'adaptive-eval-5m') {
        nextDailyBlocks.evaluation5m = true;
      }

      const nextMasteredTerms = Array.from(
        new Set([...prev.masteredTermIds, ...(payload.learnedTermIds ?? [])])
      );

      const nextCefrHistory = passedMastery
        ? appendCefrSnapshot(
            prev.cefrHistory,
            prev.cefrLevel,
            nextSkills,
            isCurriculumLesson
              ? `Lección ${activeLesson.lesson.number} dominada`
              : activeLesson.lesson.titleEs
          )
        : prev.cefrHistory;

      return {
        ...prev,
        xp: prev.xp + payload.earnedXp,
        dailyXp: prev.dailyXp + payload.earnedXp,
        studyMinutesTotal: prev.studyMinutesTotal + payload.elapsedMinutes,
        weeklyXp: {
          ...prev.weeklyXp,
          [today]: (prev.weeklyXp[today] ?? prev.dailyXp) + payload.earnedXp,
        },
        hearts: nextHearts,
        skills: nextSkills,
        cefrHistory: nextCefrHistory,
        completedLessonIds: nextCompleted,
        masteredLessonIds: nextMastered,
        lessonScores: nextLessonScores,
        masteredTermIds: nextMasteredTerms,
        weakExerciseIds: updatedWeak,
        mistakeHistory: nextMistakes,
        dailyPlanBlocks: nextDailyBlocks,
      };
    });
    triggerXpCelebration(
      payload.earnedXp,
      passedMastery
        ? `¡Lección ${activeLesson.lesson.number} dominada (${payload.accuracyPct}%)!`
        : `Práctica registrada (${payload.accuracyPct}%)`
    );
    markUnsynced(
      passedMastery
        ? `Lección ${activeLesson.lesson.number} dominada (${payload.accuracyPct}%)`
        : `Práctica de lección ${activeLesson.lesson.number}`
    );
  };

  const handleCompleteDiagnostic = (result: {
    cefrLevel: CefrLevel;
    skills: SkillProfile;
    xpEarned: number;
  }) => {
    const today = getTodayIso();
    setProgress((prev) => ({
      ...prev,
      cefrLevel: result.cefrLevel,
      diagnosticCompleted: true,
      skills: result.skills,
      cefrHistory: appendCefrSnapshot(
        prev.cefrHistory,
        result.cefrLevel,
        result.skills,
        `Diagnóstico MCER ${result.cefrLevel}`
      ),
      xp: prev.xp + result.xpEarned,
      dailyXp: prev.dailyXp + result.xpEarned,
      studyMinutesTotal: prev.studyMinutesTotal + 3,
      weeklyXp: {
        ...prev.weeklyXp,
        [today]: (prev.weeklyXp[today] ?? prev.dailyXp) + result.xpEarned,
      },
    }));
    setShowDiagnostic(false);
    triggerXpCelebration(result.xpEarned, `Nivel calibrado: MCER ${result.cefrLevel}`);
    markUnsynced(`Evaluación MCER ${result.cefrLevel}`);
  };

  const handleReviewSrsCard = (
    termId: string,
    quality: 'forgot' | 'hard' | 'good' | 'easy'
  ) => {
    const today = getTodayIso();
    setProgress((prev) => {
      const updatedCard = scheduleSrsCard(prev.srsCards[termId], termId, quality);
      const nextMasteredTerms =
        quality === 'easy' && !prev.masteredTermIds.includes(termId)
          ? [...prev.masteredTermIds, termId]
          : quality === 'forgot'
          ? prev.masteredTermIds.filter((id) => id !== termId)
          : prev.masteredTermIds;

      const nextSkills = {
        ...prev.skills,
        technicalVocab: Math.min(
          100,
          prev.skills.technicalVocab + (quality === 'forgot' ? 0 : 1)
        ),
      };

      return {
        ...prev,
        xp: prev.xp + 2,
        dailyXp: prev.dailyXp + 2,
        weeklyXp: {
          ...prev.weeklyXp,
          [today]: (prev.weeklyXp[today] ?? prev.dailyXp) + 2,
        },
        srsCards: {
          ...prev.srsCards,
          [termId]: updatedCard,
        },
        masteredTermIds: nextMasteredTerms,
        skills: nextSkills,
      };
    });
    markUnsynced('Repaso de vocabulario SRS');
  };

  const handleToggleSound = () => {
    setProgress((prev) => ({
      ...prev,
      soundEffectsEnabled: !prev.soundEffectsEnabled,
    }));
  };

  const handleToggleTheme = () => {
    setProgress((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleToggleMasteredTerm = (termId: string) => {
    setProgress((prev) => {
      const exists = prev.masteredTermIds.includes(termId);
      return {
        ...prev,
        masteredTermIds: exists
          ? prev.masteredTermIds.filter((id) => id !== termId)
          : [...prev.masteredTermIds, termId],
      };
    });
    markUnsynced('Actualización de vocabulario');
  };

  const handleUpdateDisplayName = (name: string) => {
    setProgress((prev) => ({ ...prev, displayName: name }));
    markUnsynced('Nombre de perfil actualizado');
  };

  const handleUpdateDailyGoal = (goal: number) => {
    setProgress((prev) => ({ ...prev, dailyGoal: goal }));
    markUnsynced('Meta diaria actualizada');
  };

  const handleResetProgress = () => {
    setProgress((prev) => ({
      ...resetProgressStorage(),
      theme: prev.theme,
      displayName: prev.displayName,
    }));
    markUnsynced('Reinicio de progreso');
  };

  const isCoachView = activeView === 'coach';

  if (needsAuth && !localOnlyMode) {
    return (
      <LoginScreen
        existingUser={googleUser}
        displayName={progress.displayName || googleUser?.displayName || ''}
        isSigningIn={isSigningIn}
        errorMessage={authError}
        theme={progress.theme}
        onChangeDisplayName={(name) =>
          setProgress((prev) => ({ ...prev, displayName: name }))
        }
        onToggleTheme={handleToggleTheme}
        onSignIn={handleGoogleLogin}
        onContinueLocal={() => setLocalOnlyMode(true)}
        onSwitchAccount={googleUser ? handleLogout : undefined}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F7FC] dark:bg-[#101D32] text-[#101D32] dark:text-white transition-colors">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onStartNextLesson={() => startLesson(nextLesson)}
        nextLessonLabel={
          progress.masteredLessonIds.length === 0
            ? 'Start Lesson'
            : `Lección ${nextLesson.number}`
        }
        hideMobileTopBar={isCoachView}
      />

      <main
        className={
          isCoachView
            ? 'flex-1 w-full pb-16 md:pb-6 md:max-w-6xl md:mx-auto md:px-6 md:py-5'
            : 'flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6'
        }
      >
        {!isCoachView && (
          <WorkspaceStatsBar
            progress={progress}
            googleUser={googleUser}
            spreadsheet={spreadsheet}
            hasUnsyncedChanges={hasUnsyncedChanges}
            onToggleSound={handleToggleSound}
            onToggleTheme={handleToggleTheme}
            onRecoverHearts={startRecoveryDrill}
            onOpenDiagnostic={() => setShowDiagnostic(true)}
            onRequestSync={handleOpenSyncDialog}
            onOpenLogin={() => {
              setLocalOnlyMode(false);
              setNeedsAuth(true);
            }}
          />
        )}

        {!isCoachView && googleUser && (hasUnsyncedChanges || !spreadsheet) && (
          <section
            aria-label="Sincronización pendiente con Google Sheets"
            className="bg-white dark:bg-[#172B47] border border-[#168BFF]/35 dark:border-[#00D6C5]/40 rounded-2xl px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 text-xs sm:text-sm">
              <FileSpreadsheet
                className="w-4 h-4 text-[#168BFF] dark:text-[#00D6C5] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#101D32] dark:text-white">
                  {spreadsheet
                    ? 'Tienes nuevo progreso listo para guardar en Google Sheets.'
                    : 'Crea tu hoja de cálculo para respaldar tu progreso en Google Sheets.'}
                </p>
                {spreadsheet && (
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    Hoja: {spreadsheet.title} · Evento: {lastEventLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {spreadsheet && (
                <a
                  href={spreadsheet.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-200 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Ver Sheet</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={handleOpenSyncDialog}
                className="min-h-[38px] px-4 py-1.5 text-xs font-bold text-white dark:text-[#101D32] bg-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:hover:bg-[#22EAD9] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {spreadsheet ? 'Guardar progreso' : 'Crear Google Sheet'}
              </button>
            </div>
          </section>
        )}

        {activeView === 'home' && (
          <LearningPathView
            units={UNITS}
            progress={progress}
            nextLesson={nextLesson}
            displayName={progress.displayName?.trim() || googleUser?.displayName || ''}
            onUpdateDisplayName={handleUpdateDisplayName}
            onStartLesson={(lesson) => startLesson(lesson)}
            onInspectUnit={(unit) => setInspectingUnit(unit)}
            onOpenCoach={() => setActiveView('coach')}
            onOpenSrs={openSrsInProfile}
            onOpenTools={openToolsInProfile}
            onOpenDiagnostic={() => setShowDiagnostic(true)}
            onOpenAchievements={() => setActiveView('achievements')}
            onLaunchAdaptiveEval={launchAdaptiveEval}
            onLaunchRecommendation={handleLaunchRecommendation}
            onClaimChallenge={handleClaimChallenge}
          />
        )}

        {activeView === 'progress' && (
          <ProgressView
            progress={progress}
            onOpenDiagnostic={() => setShowDiagnostic(true)}
            onOpenCoach={() => setActiveView('coach')}
            onOpenToolsMistakes={() => openToolsInProfile('mistakes')}
            onLaunchRecommendation={handleLaunchRecommendation}
          />
        )}

        {activeView === 'achievements' && (
          <AchievementsView
            progress={progress}
            nextLesson={nextLesson}
            onStartLesson={(lesson) => startLesson(lesson)}
            onOpenCoach={() => setActiveView('coach')}
            onOpenSrs={openSrsInProfile}
            onOpenTools={openToolsInProfile}
            onClaimChallenge={handleClaimChallenge}
          />
        )}

        {activeView === 'coach' && (
          <AiSpeakingCoachView
            cefrLevel={progress.cefrLevel}
            onEarnXp={(xp, mins) => handleEarnXp(xp, mins ?? 0, 'Turno en AI Coach')}
            onRecordMistake={handleRecordMistake}
            onCompleteConversationBlock={() =>
              handleCompleteDailyBlock('conversation10m')
            }
            onBack={() => setActiveView('home')}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            progress={progress}
            activeTab={profileTab}
            toolsTab={toolsTab}
            googleUser={googleUser}
            spreadsheet={spreadsheet}
            lastSyncedAt={lastSyncedAt}
            hasUnsyncedChanges={hasUnsyncedChanges}
            sheetsStatusMessage={sheetsStatusMessage}
            onChangeTab={setProfileTab}
            onUpdateDisplayName={handleUpdateDisplayName}
            onUpdateDailyGoal={handleUpdateDailyGoal}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onOpenDiagnostic={() => setShowDiagnostic(true)}
            onResetProgress={handleResetProgress}
            onReviewSrsCard={handleReviewSrsCard}
            onToggleMasteredTerm={handleToggleMasteredTerm}
            onCompleteDailyBlock={handleCompleteDailyBlock}
            onLaunchCustomLesson={(lesson, isRecovery) =>
              startLesson(lesson, Boolean(isRecovery))
            }
            onEarnXp={(xp) => handleEarnXp(xp, 1, 'Práctica en Taller Pro')}
            onRequestSaveToSheets={handleOpenSyncDialog}
            onRequestCreateNewSheet={handleRequestCreateNewSheet}
            onLoadFromSheets={handleLoadFromSheets}
            onLinkSpreadsheetByInput={handleLinkSpreadsheetByInput}
            onOpenLogin={() => {
              setLocalOnlyMode(false);
              setNeedsAuth(true);
            }}
            onLogout={handleLogout}
          />
        )}
      </main>

      {!isCoachView && (
        <footer className="border-t border-slate-200 dark:border-[#244D68]/60 bg-white dark:bg-[#0D182A] mt-10 pb-20 md:pb-0 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>HVAC English Pro · Learn English. Grow Your Career.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setActiveView('progress')}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              Progress
            </button>
            <button
              type="button"
              onClick={() => setActiveView('achievements')}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              Achievements
            </button>
            <button
              type="button"
              onClick={() => setActiveView('coach')}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              AI Coach
            </button>
            <button
              type="button"
              onClick={openSrsInProfile}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              Vocabulario SRS
            </button>
            <button
              type="button"
              onClick={() => openToolsInProfile('email')}
              className="hover:text-[#101D32] dark:hover:text-[#00D6C5] transition-colors"
            >
              Taller Pro
            </button>
          </div>
        </div>
        </footer>
      )}

      {inspectingUnit && (
        <LessonOverviewModal
          unit={inspectingUnit}
          progress={progress}
          onStartLesson={(lesson) => startLesson(lesson)}
          onClose={() => setInspectingUnit(null)}
        />
      )}

      {activeLesson && (
        <LessonPlayerModal
          key={`${activeLesson.lesson.id}-${activeLesson.isRecovery ? 'rec' : 'std'}`}
          lesson={activeLesson.lesson}
          hearts={progress.hearts}
          maxHearts={progress.maxHearts}
          soundEnabled={progress.soundEffectsEnabled}
          isRecoveryMode={activeLesson.isRecovery}
          onLoseHeart={handleLoseHeart}
          onCompleteLesson={handleCompleteLesson}
          onStartRecovery={startRecoveryDrill}
          onOpenAchievements={() => setActiveView('achievements')}
          onClose={() => setActiveLesson(null)}
        />
      )}

      {showDiagnostic && (
        <DiagnosticModal
          onComplete={handleCompleteDiagnostic}
          onClose={() => setShowDiagnostic(false)}
        />
      )}

      {pendingSyncModal && (
        <GoogleSheetsSyncModal
          action={pendingSyncModal}
          localProgress={progress}
          userEmail={googleUser?.email ?? null}
          isProcessing={isSyncingSheets}
          errorMessage={syncModalError}
          onConfirm={handleConfirmSyncModal}
          onCancel={() => {
            if (!isSyncingSheets) {
              setPendingSyncModal(null);
              setSyncModalError(null);
            }
          }}
        />
      )}

      <XpCelebrationToast event={xpToast} />
    </div>
  );
}
