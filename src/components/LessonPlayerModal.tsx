import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Heart,
  Mic,
  Play,
  RotateCcw,
  Square,
  Trophy,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UNITS } from '../data/curriculum';
import { Exercise, Lesson, MistakeEntry, SkillProfile } from '../types/learning';
import { postJsonSafe } from '../utils/api';
import {
  blobToBase64,
  getBestRecorderMimeType,
  LiveSpeechSession,
  playFeedbackTone,
  speakEnglish,
  speakNaturalAiOrLocal,
  startBrowserSpeechBackup,
  stopAllSpeech,
} from '../utils/audio';
import { HVAC_ROOFTOP_HERO_IMAGE, HvacMascot } from './HvacMascot';
import { HvacVisualCard } from './HvacVisualCard';

export interface LessonCompletionPayload {
  earnedXp: number;
  accuracyPct: number;
  weakIds: string[];
  learnedTermIds: string[];
  skillDeltas: Partial<SkillProfile>;
  newMistakes: Array<Omit<MistakeEntry, 'id' | 'dateIso'>>;
  elapsedMinutes: number;
}

interface LessonPlayerModalProps {
  lesson: Lesson;
  hearts: number;
  maxHearts: number;
  soundEnabled: boolean;
  isRecoveryMode?: boolean;
  onLoseHeart: () => void;
  onCompleteLesson: (payload: LessonCompletionPayload) => void;
  onStartRecovery: () => void;
  onOpenAchievements?: () => void;
  onClose: () => void;
}

interface SpeakingEval {
  status: 'correct' | 'almost' | 'retry';
  overallScore?: number;
  score?: number;
  technicalTermsScore?: number;
  clarityScore?: number;
  fluencyScore?: number;
  intonationScore?: number;
  comprehensibilityScore?: number;
  feedbackEs: string;
  tipEs: string;
  correctedEn: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const WAVE_HEIGHTS = [14, 24, 34, 20, 38, 28, 16, 30, 22, 14];

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function modalityHeaderLabel(ex: Exercise): string {
  switch (ex.type) {
    case 'listening':
      return 'Listening';
    case 'speaking':
      return 'Speaking Practice';
    case 'fill_blank':
    case 'word_bank':
    case 'spot_error':
      return 'Complete the Sentence';
    case 'complete_conversation':
      return 'Conversation';
    case 'image_match':
    case 'match_pairs':
    case 'multiple_choice':
      return 'Vocabulary & Terms';
    default:
      return 'Practice';
  }
}

export function LessonPlayerModal({
  lesson,
  hearts,
  maxHearts,
  soundEnabled,
  isRecoveryMode = false,
  onLoseHeart,
  onCompleteLesson,
  onStartRecovery,
  onOpenAchievements,
  onClose,
}: LessonPlayerModalProps) {
  const exercises = lesson.exercises;
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedWordIndices, setSelectedWordIndices] = useState<number[]>([]);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [weakIds, setWeakIds] = useState<string[]>([]);
  const [learnedTermIds, setLearnedTermIds] = useState<string[]>([]);
  const [skillDeltas, setSkillDeltas] = useState<Partial<SkillProfile>>({});
  const [newMistakes, setNewMistakes] = useState<
    Array<Omit<MistakeEntry, 'id' | 'dateIso'>>
  >([]);
  const [isFinished, setIsFinished] = useState(false);

  // Audio playback visual indicator
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Match pairs & image match state
  const [selectedEnId, setSelectedEnId] = useState<string | null>(null);
  const [selectedEsId, setSelectedEsId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [pairErrorMsg, setPairErrorMsg] = useState<string | null>(null);
  const [showDialogueEs, setShowDialogueEs] = useState(false);

  // Speaking exercise state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isEvaluatingSpeech, setIsEvaluatingSpeech] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speakingEval, setSpeakingEval] = useState<SpeakingEval | null>(null);
  const [speakingError, setSpeakingError] = useState<string | null>(null);
  const [manualSpeechInput, setManualSpeechInput] = useState('');

  const startTimeRef = useRef<number>(Date.now());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const liveSpeechRef = useRef<LiveSpeechSession | null>(null);
  const micInitLockRef = useRef(false);
  const evalLockRef = useRef(false);
  const checkLockRef = useRef(false);
  const continueLockRef = useRef(false);
  const finishReportedRef = useRef(false);
  const selectedEnRef = useRef<string | null>(null);
  const selectedEsRef = useRef<string | null>(null);
  const exerciseEpochRef = useRef(0);

  const current: Exercise | undefined = exercises[index];
  const parentUnit = useMemo(
    () => UNITS.find((u) => u.id === lesson.unitId) ?? UNITS[1],
    [lesson.unitId]
  );

  const playClip = (text: string, rate: 'normal' | 'slow' = 'normal') => {
    speakNaturalAiOrLocal(text, rate, {
      onStart: () => setIsPlayingAudio(true),
      onEnd: () => setIsPlayingAudio(false),
    });
  };

  const shuffledBank = useMemo(() => {
    if (!current?.wordBank) return [];
    return deterministicShuffle(
      current.wordBank.map((word, idx) => ({ word, origIdx: idx })),
      current.id
    );
  }, [current]);

  const shuffledLeftPairs = useMemo(() => {
    if (!current?.pairs) return [];
    return deterministicShuffle(current.pairs, `${current.id}-left`);
  }, [current]);

  const shuffledRightPairs = useMemo(() => {
    if (!current?.pairs) return [];
    return deterministicShuffle(current.pairs, `${current.id}-right`);
  }, [current]);

  const shuffledImageVisuals = useMemo(() => {
    if (!current?.imageItems) return [];
    return deterministicShuffle(current.imageItems, `${current.id}-img-visual`);
  }, [current]);

  const shuffledImageWords = useMemo(() => {
    if (!current?.imageItems) return [];
    return deterministicShuffle(current.imageItems, `${current.id}-img-word`);
  }, [current]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      liveSpeechRef.current?.stop();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    exerciseEpochRef.current += 1;
    checkLockRef.current = false;
    continueLockRef.current = false;
    evalLockRef.current = false;
    micInitLockRef.current = false;
    selectedEnRef.current = null;
    selectedEsRef.current = null;

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    liveSpeechRef.current?.stop();
    liveSpeechRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    setSelectedOption(null);
    setSelectedWordIndices([]);
    setStatus('idle');
    setSelectedEnId(null);
    setSelectedEsId(null);
    setMatchedPairIds([]);
    setPairErrorMsg(null);
    setShowDialogueEs(false);
    setSpokenTranscript('');
    setSpeakingEval(null);
    setSpeakingError(null);
    setManualSpeechInput('');
    setIsRecording(false);
    setRecordSeconds(0);
    setIsEvaluatingSpeech(false);
    setIsPlayingAudio(false);

    if (
      (current?.type === 'listening' || current?.type === 'speaking') &&
      current.audioText
    ) {
      const timer = setTimeout(() => {
        playClip(current.audioText!, 'normal');
      }, 240);
      return () => clearTimeout(timer);
    }
  }, [index, current]);

  const recordSkillDelta = (ex: Exercise, delta: number) => {
    const dim: keyof SkillProfile =
      ex.skillFocus ??
      (ex.type === 'listening'
        ? 'listening'
        : ex.type === 'speaking'
        ? 'pronunciation'
        : ex.type === 'spot_error'
        ? 'grammar'
        : ex.type === 'complete_conversation'
        ? 'conversation'
        : 'technicalVocab');
    setSkillDeltas((prev) => ({
      ...prev,
      [dim]: (prev[dim] ?? 0) + delta,
    }));
  };

  const registerRelatedTerms = (ex: Exercise) => {
    const collected: string[] = [...(ex.relatedTermIds ?? [])];
    if (ex.imageItems) {
      ex.imageItems.forEach((item) => {
        if (item.termId) collected.push(item.termId);
      });
    }
    if (collected.length > 0) {
      setLearnedTermIds((prev) => Array.from(new Set([...prev, ...collected])));
    }
  };

  useEffect(() => {
    const totalNeeded =
      current?.type === 'match_pairs'
        ? current.pairs?.length ?? 0
        : current?.type === 'image_match'
        ? current.imageItems?.length ?? 0
        : 0;

    if (
      totalNeeded > 0 &&
      matchedPairIds.length === totalNeeded &&
      status === 'idle' &&
      current
    ) {
      setStatus('correct');
      setCorrectCount((c) => c + 1);
      setCombo((c) => c + 1);
      recordSkillDelta(current, 2);
      registerRelatedTerms(current);
      playFeedbackTone('correct', soundEnabled);
    }
  }, [matchedPairIds, current, status, soundEnabled]);

  const handlePairSelect = (side: 'en' | 'es', pairId: string, textToSpeak?: string) => {
    if (status !== 'idle' || matchedPairIds.includes(pairId)) return;
    setPairErrorMsg(null);

    if (side === 'en') {
      if (textToSpeak) speakEnglish(textToSpeak);
      const nextEn = selectedEnRef.current === pairId ? null : pairId;
      selectedEnRef.current = nextEn;
      setSelectedEnId(nextEn);
      if (nextEn && selectedEsRef.current) {
        evaluatePair(nextEn, selectedEsRef.current);
      }
    } else {
      const nextEs = selectedEsRef.current === pairId ? null : pairId;
      selectedEsRef.current = nextEs;
      setSelectedEsId(nextEs);
      if (selectedEnRef.current && nextEs) {
        evaluatePair(selectedEnRef.current, nextEs);
      }
    }
  };

  const evaluatePair = (enId: string, esId: string) => {
    selectedEnRef.current = null;
    selectedEsRef.current = null;
    setSelectedEnId(null);
    setSelectedEsId(null);

    if (enId === esId) {
      setMatchedPairIds((prev) => (prev.includes(enId) ? prev : [...prev, enId]));
      playFeedbackTone('correct', soundEnabled);
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setPairErrorMsg('Esa pareja no coincide. Intenta otra combinación.');
      setCombo(0);
      if (current && !weakIds.includes(current.id)) {
        setWeakIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      }
      if (!isRecoveryMode) {
        onLoseHeart();
      }
    }
  };

  const toggleWordFromBank = (bankIndex: number) => {
    if (status !== 'idle') return;
    const item = shuffledBank[bankIndex];
    if (item) {
      speakEnglish(item.word, 1.0);
    }
    setSelectedWordIndices((prev) =>
      prev.includes(bankIndex) ? prev.filter((i) => i !== bankIndex) : [...prev, bankIndex]
    );
  };

  const evaluateSpokenText = async (transcript: string, epochSnapshot = exerciseEpochRef.current) => {
    if (!current || evalLockRef.current || status !== 'idle') return;
    evalLockRef.current = true;
    const target = current.targetEn || current.correctAnswer;
    setSpokenTranscript(transcript);
    setIsEvaluatingSpeech(true);
    setSpeakingError(null);

    try {
      const { ok, data } = await postJsonSafe<SpeakingEval>(
        '/api/speaking/evaluate',
        {
          targetEn: target,
          spokenText: transcript,
          contextEs: current.promptEs,
        },
        'No se pudo evaluar la pronunciación.',
        25000
      );
      if (epochSnapshot !== exerciseEpochRef.current) return;
      if (!ok) {
        throw new Error(data.error || 'No se pudo evaluar la pronunciación.');
      }

      setSpeakingEval(data);
      if (data.status === 'correct' || data.status === 'almost') {
        setStatus('correct');
        setCorrectCount((c) => c + 1);
        setCombo((c) => c + 1);
        recordSkillDelta(current, 3);
        registerRelatedTerms(current);
        playFeedbackTone('correct', soundEnabled);
      } else {
        setStatus('wrong');
        setCombo(0);
        recordSkillDelta(current, -1);
        playFeedbackTone('wrong', soundEnabled);
        if (!weakIds.includes(current.id)) {
          setWeakIds((prev) => [...prev, current.id]);
        }
        setNewMistakes((prev) => [
          ...prev,
          {
            source: 'Pronunciación',
            whatYouSaid: transcript,
            correctedEn: data.correctedEn || target,
            explanationEs: `${data.feedbackEs} ${data.tipEs}`,
          },
        ]);
        if (!isRecoveryMode) {
          onLoseHeart();
        }
      }
    } catch (err) {
      if (epochSnapshot === exerciseEpochRef.current) {
        setSpeakingError(
          err instanceof Error
            ? err.message
            : 'Error al evaluar tu frase hablada.'
        );
      }
    } finally {
      evalLockRef.current = false;
      if (epochSnapshot === exerciseEpochRef.current) {
        setIsEvaluatingSpeech(false);
      }
    }
  };

  const startSpeakingRecording = async () => {
    if (
      micInitLockRef.current ||
      evalLockRef.current ||
      isRecording ||
      isEvaluatingSpeech ||
      status !== 'idle'
    ) {
      return;
    }
    micInitLockRef.current = true;
    const epochSnapshot = exerciseEpochRef.current;
    setSpeakingError(null);
    stopAllSpeech();

    if (!navigator?.mediaDevices?.getUserMedia) {
      micInitLockRef.current = false;
      setSpeakingError(
        'No se detectó acceso al micrófono. Puedes escribir la frase abajo para practicar.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (epochSnapshot !== exerciseEpochRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const browserBackupText = liveSpeechRef.current?.getTranscript() ?? '';
        liveSpeechRef.current?.stop();
        liveSpeechRef.current = null;

        stream.getTracks().forEach((t) => t.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }

        if (epochSnapshot !== exerciseEpochRef.current) return;

        const blobMime = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, {
          type: blobMime,
        });

        if (blob.size < 100 && !browserBackupText) {
          setSpeakingError(
            'No se escuchó audio. Verifica que el micrófono no esté silenciado.'
          );
          return;
        }

        setIsEvaluatingSpeech(true);
        try {
          let transcript = '';
          if (blob.size >= 100) {
            try {
              const audioBase64 = await blobToBase64(blob);
              const { ok: trOk, data: trData } = await postJsonSafe<{
                transcript?: string;
              }>(
                '/api/speaking/transcribe',
                {
                  audioBase64,
                  mimeType: blob.type || blobMime,
                },
                'No se pudo transcribir el audio.',
                25000
              );
              if (epochSnapshot !== exerciseEpochRef.current) return;
              if (trOk && typeof trData.transcript === 'string') {
                transcript = trData.transcript.trim();
              } else if (!browserBackupText) {
                throw new Error(trData.error || 'No se pudo transcribir el audio.');
              }
            } catch (trErr) {
              if (!browserBackupText) {
                throw trErr;
              }
            }
          }

          if (epochSnapshot !== exerciseEpochRef.current) return;

          const finalTranscript = transcript || browserBackupText;
          if (!finalTranscript) {
            setSpeakingError(
              'No se detectaron palabras claras. Habla un poco más fuerte e intenta de nuevo.'
            );
            setIsEvaluatingSpeech(false);
            return;
          }
          await evaluateSpokenText(finalTranscript, epochSnapshot);
        } catch (err) {
          if (epochSnapshot === exerciseEpochRef.current) {
            setSpeakingError(
              err instanceof Error ? err.message : 'Error al procesar tu audio.'
            );
            setIsEvaluatingSpeech(false);
          }
        }
      };

      liveSpeechRef.current = startBrowserSpeechBackup();
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 14) {
            stopSpeakingRecording();
            return 15;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setSpeakingError(
        'No tenemos permiso de micrófono. Actívalo o escribe la frase abajo.'
      );
    } finally {
      micInitLockRef.current = false;
    }
  };

  const stopSpeakingRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const canCheck = useMemo(() => {
    if (!current || status !== 'idle') return false;
    if (current.type === 'word_bank') return selectedWordIndices.length > 0;
    if (
      current.type === 'match_pairs' ||
      current.type === 'image_match' ||
      current.type === 'speaking'
    ) {
      return false;
    }
    return selectedOption !== null;
  }, [current, status, selectedWordIndices, selectedOption]);

  const handleCheck = () => {
    if (!current || status !== 'idle' || checkLockRef.current) return;
    checkLockRef.current = true;

    let isCorrect = false;
    let userResponseText = selectedOption ?? '';

    if (current.type === 'word_bank') {
      const assembled = selectedWordIndices
        .map((idx) => shuffledBank[idx]?.word ?? '')
        .join(' ')
        .trim();
      userResponseText = assembled;
      isCorrect = assembled.toLowerCase() === current.correctAnswer.trim().toLowerCase();
    } else {
      isCorrect = selectedOption === current.correctAnswer;
    }

    if (isCorrect) {
      setStatus('correct');
      setCorrectCount((c) => c + 1);
      setCombo((c) => c + 1);
      recordSkillDelta(current, 2);
      registerRelatedTerms(current);
      playFeedbackTone('correct', soundEnabled);
      if (current.audioText) {
        playClip(current.audioText, 'normal');
      } else if (current.correctedSentenceEn) {
        playClip(current.correctedSentenceEn, 'normal');
      }
    } else {
      setStatus('wrong');
      setCombo(0);
      recordSkillDelta(current, -1);
      playFeedbackTone('wrong', soundEnabled);
      if (!weakIds.includes(current.id)) {
        setWeakIds((prev) => [...prev, current.id]);
      }
      setNewMistakes((prev) => [
        ...prev,
        {
          source: 'Lección',
          whatYouSaid: userResponseText || '(sin respuesta)',
          correctedEn:
            current.correctedSentenceEn ||
            current.targetEn ||
            current.audioText ||
            current.correctAnswer,
          explanationEs: current.tipEs,
        },
      ]);
      if (!isRecoveryMode) {
        onLoseHeart();
      }
    }
  };

  const handleContinue = () => {
    if (continueLockRef.current || status === 'idle' || isFinished) return;
    continueLockRef.current = true;
    stopAllSpeech();

    if (index + 1 >= exercises.length) {
      if (finishReportedRef.current) return;
      finishReportedRef.current = true;
      const accuracyPct = Math.round((correctCount / exercises.length) * 100);
      const bonus = accuracyPct === 100 ? 5 : 0;
      const earnedXp =
        accuracyPct >= 80 || isRecoveryMode
          ? lesson.xpReward + bonus
          : Math.round(lesson.xpReward * 0.4);
      const elapsedMinutes = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 60000)
      );
      setIsFinished(true);
      playFeedbackTone('complete', soundEnabled);
      onCompleteLesson({
        earnedXp,
        accuracyPct,
        weakIds,
        learnedTermIds,
        skillDeltas,
        newMistakes,
        elapsedMinutes,
      });
    } else {
      setIndex(index + 1);
    }
  };

  const handleRestart = () => {
    stopAllSpeech();
    startTimeRef.current = Date.now();
    finishReportedRef.current = false;
    continueLockRef.current = false;
    checkLockRef.current = false;
    evalLockRef.current = false;
    micInitLockRef.current = false;
    setIndex(0);
    setCorrectCount(0);
    setCombo(0);
    setWeakIds([]);
    setLearnedTermIds([]);
    setSkillDeltas({});
    setNewMistakes([]);
    setIsFinished(false);
    setStatus('idle');
    setSelectedOption(null);
    setSelectedWordIndices([]);
    setMatchedPairIds([]);
    setSelectedEnId(null);
    setSelectedEsId(null);
    setPairErrorMsg(null);
    setShowDialogueEs(false);
  };

  // Out of Hearts modal
  if (!isRecoveryMode && hearts <= 0 && !isFinished) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F3F7FC] dark:bg-[#101D32] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="max-w-md w-full bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-2xl"
        >
          <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto">
            <Heart className="w-8 h-8 text-rose-500 fill-rose-500" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#101D32] dark:text-white">
              Te quedaste sin vidas
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Haz un repaso rápido de 3 preguntas para recuperar +3 vidas al instante y seguir entrenando.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onStartRecovery}
              className="min-h-[48px] w-full px-4 py-3 text-sm font-bold text-[#101D32] bg-[#00D6C5] hover:bg-[#22EAD9] rounded-xl transition-colors"
            >
              Recuperar +3 vidas con repaso rápido
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] w-full px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl transition-colors"
            >
              Volver al inicio
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Celebratory Completion Screen matching Reference Screen #5 ("You did it!")
  if (isFinished) {
    const accuracy = Math.round((correctCount / exercises.length) * 100);
    const passedMastery = accuracy >= 80 || isRecoveryMode;
    const bonus = accuracy === 100 ? 5 : 0;
    const totalXp = passedMastery
      ? lesson.xpReward + bonus
      : Math.round(lesson.xpReward * 0.4);

    return (
      <div className="fixed inset-0 z-50 bg-[#F3F7FC] dark:bg-[#101D32] flex items-center justify-center p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="relative max-w-lg w-full bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-6 sm:p-8 space-y-6 text-center shadow-2xl overflow-hidden"
        >
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[#FFC857]/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative flex flex-col items-center space-y-3">
            <div className="flex items-center justify-center gap-4">
              <HvacMascot size="md" />
              <motion.div
                initial={{ scale: 0.65, rotate: -10 }}
                animate={{ scale: [0.65, 1.12, 1], rotate: [0, 6, 0] }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className={`w-20 h-20 rounded-3xl border flex items-center justify-center ${
                  passedMastery
                    ? 'bg-[#FFC857]/15 border-[#FFC857]/50'
                    : 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700'
                }`}
              >
                {passedMastery ? (
                  <Trophy className="w-10 h-10 text-[#FFC857]" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-10 h-10 text-amber-500" aria-hidden="true" />
                )}
              </motion.div>
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-3xl font-bold text-[#101D32] dark:text-white">
                {passedMastery ? 'You did it!' : '¡Casi lo logras!'}
              </h2>
              <p
                className={`text-sm font-bold ${
                  passedMastery
                    ? 'text-[#00D6C5]'
                    : 'text-amber-600 dark:text-[#FFC857]'
                }`}
              >
                {isRecoveryMode
                  ? 'Vidas recuperadas · +3 corazones'
                  : passedMastery
                  ? `You earned +${totalXp} XP · Dominio ≥80%`
                  : `Obtuviste ${accuracy}% (se requiere ≥80% para dominar)`}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {lesson.titleEs}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">XP ganado</p>
              <p className="font-mono text-2xl font-bold text-[#FFC857] tabular-nums mt-1">
                +{totalXp}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Precisión</p>
              <p
                className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
                  passedMastery
                    ? 'text-[#00D6C5]'
                    : 'text-amber-500'
                }`}
              >
                {accuracy}%
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Aciertos</p>
              <p className="font-mono text-2xl font-bold text-[#101D32] dark:text-white tabular-nums mt-1">
                {correctCount}/{exercises.length}
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {passedMastery
              ? accuracy === 100
                ? '¡Desempeño perfecto! Demostraste dominio total y ganaste +5 XP de bono.'
                : 'Superaste el umbral mínimo de 80% para acreditar dominio real en esta lección.'
              : 'Para acreditar dominio profesional exigimos ≥80% de precisión. Repite para reforzar tus errores.'}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            {!passedMastery ? (
              <>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#101D32] bg-[#FFC857] hover:bg-[#FFD37A] rounded-2xl transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Repetir para dominar (≥80%)</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl"
                >
                  Salir
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-2xl shadow-[0_8px_22px_rgba(22,139,255,0.3)] transition-colors"
                >
                  <span>Continuar</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                {onOpenAchievements && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAchievements();
                    }}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#101D32] bg-[#00D6C5] hover:bg-[#22EAD9] rounded-2xl transition-colors"
                  >
                    <Award className="w-4 h-4" aria-hidden="true" />
                    <span>Ver logros</span>
                  </button>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  if (!current) return null;

  const progressPct = Math.round(
    ((index + (status !== 'idle' ? 1 : 0)) / exercises.length) * 100
  );
  const overallSpeechScore =
    speakingEval?.overallScore ?? speakingEval?.score ?? null;

  const isGrammarScene =
    current.type === 'fill_blank' ||
    current.type === 'word_bank' ||
    current.type === 'spot_error';

  return (
    <div className="fixed inset-0 z-50 bg-[#F3F7FC] dark:bg-[#101D32] flex flex-col">
      {/* Top Progress Header matching Reference */}
      <header className="bg-white dark:bg-[#0D182A] border-b border-slate-200 dark:border-[#244D68]/70 px-4 sm:px-6 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Salir de la lección"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-200 hover:text-[#168BFF] dark:hover:text-[#00D6C5] shrink-0 rounded-xl"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span className="hidden sm:inline">Salir</span>
          </button>

          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-[#101D32] dark:text-white truncate">
                {modalityHeaderLabel(current)}
              </span>
              <span className="font-mono font-semibold text-slate-500 dark:text-slate-300 tabular-nums shrink-0">
                {index + 1}/{exercises.length}
              </span>
            </div>
            <div className="h-2.5 bg-slate-100 dark:bg-[#1B3152] rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {combo >= 2 && (
              <span className="font-mono text-xs font-bold text-[#FFC857] tabular-nums">
                x{combo}
              </span>
            )}
            {!isRecoveryMode && (
              <div className="flex items-center gap-1">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" aria-hidden="true" />
                <span className="font-mono text-sm font-bold text-[#101D32] dark:text-white tabular-nums">
                  {hearts}
                </span>
              </div>
            )}
            {current.audioText && (
              <button
                type="button"
                onClick={() => playClip(current.audioText!, 'normal')}
                aria-label="Reproducir audio"
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] flex items-center justify-center text-[#168BFF] dark:text-[#00D6C5]"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 sm:py-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10 }}
            animate={
              status === 'wrong'
                ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
                : { opacity: 1, y: 0, x: 0 }
            }
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="max-w-2xl mx-auto space-y-5"
          >
            {/* Compact Unit Context Strip */}
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-300">
              <span className="font-semibold text-[#168BFF] dark:text-[#00D6C5] truncate">
                {isRecoveryMode
                  ? 'Repaso de recuperación'
                  : `${parentUnit.titleEn} · Lección ${lesson.number}`}
              </span>
              <span className="truncate">{lesson.titleEs}</span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#101D32] dark:text-white text-balance text-center sm:text-left">
              {current.promptEs}
            </h2>

            {/* LISTENING PLAYER (Animated Soundwave + Big Circular Play Button matching Screen #3) */}
            {current.type === 'listening' && current.audioText && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-6 space-y-5 shadow-sm">
                <div className="flex items-center justify-center gap-3 sm:gap-5">
                  {/* Left Soundwave Bars */}
                  <div className="flex items-center gap-1 h-11" aria-hidden="true">
                    {WAVE_HEIGHTS.slice(0, 5).map((h, i) => (
                      <span
                        key={`wl-${i}`}
                        style={{
                          height: `${h}px`,
                          animationDelay: `${i * 0.11}s`,
                        }}
                        className={`w-1.5 rounded-full bg-gradient-to-t from-[#168BFF] to-[#00D6C5] transition-all ${
                          isPlayingAudio ? 'animate-wave-bar' : 'opacity-65'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Center Glowing Circular Play Trigger */}
                  <button
                    type="button"
                    onClick={() => playClip(current.audioText!, 'normal')}
                    aria-label="Reproducir audio en inglés"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-[#168BFF] to-[#00D6C5] text-white flex items-center justify-center shadow-[0_10px_30px_rgba(22,139,255,0.4)] hover:scale-105 active:scale-95 transition-transform shrink-0"
                  >
                    <Play className="w-7 h-7 fill-current ml-1" aria-hidden="true" />
                  </button>

                  {/* Right Soundwave Bars */}
                  <div className="flex items-center gap-1 h-11" aria-hidden="true">
                    {WAVE_HEIGHTS.slice(5).map((h, i) => (
                      <span
                        key={`wr-${i}`}
                        style={{
                          height: `${h}px`,
                          animationDelay: `${(i + 2) * 0.11}s`,
                        }}
                        className={`w-1.5 rounded-full bg-gradient-to-t from-[#168BFF] to-[#00D6C5] transition-all ${
                          isPlayingAudio ? 'animate-wave-bar' : 'opacity-65'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => playClip(current.audioText!, 'normal')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Escuchar normal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playClip(current.audioText!, 'slow')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
                  >
                    <Turtle className="w-3.5 h-3.5 text-[#00D6C5]" aria-hidden="true" />
                    <span>0.7x Lento</span>
                  </button>
                </div>
              </div>
            )}

            {/* MULTIPLE CHOICE AUDIO PROMPT */}
            {current.audioText && current.type === 'multiple_choice' && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#101D32] dark:text-white">
                    Contexto en ingeniería: escucha el ejemplo
                  </p>
                  {current.phonetic && (
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-300">
                      {current.phonetic}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playClip(current.audioText!, 'normal')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Escuchar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playClip(current.audioText!, 'slow')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
                  >
                    <Turtle className="w-4 h-4 text-[#00D6C5]" aria-hidden="true" />
                    <span>0.7x</span>
                  </button>
                </div>
              </div>
            )}

            {/* GRAMMAR VISUAL HEADER CARD (Matching Screen #7 Complete the Sentence) */}
            {isGrammarScene && (
              <div className="relative h-28 sm:h-32 rounded-2xl overflow-hidden border border-slate-200 dark:border-[#244D68] bg-[#101D32]">
                <img
                  src={HVAC_ROOFTOP_HERO_IMAGE}
                  alt="Escena industrial HVAC"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#101D32]/90 via-[#101D32]/65 to-transparent flex items-center px-5"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#00D6C5]">
                      HVAC Grammar & Structure
                    </p>
                    <p className="text-sm font-semibold text-white">
                      {current.type === 'fill_blank'
                        ? 'Completa la oración técnica con precisión'
                        : current.type === 'word_bank'
                        ? 'Ordena las palabras en inglés profesional'
                        : 'Detecta y corrige el error en el reporte'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* SPEAKING EXERCISE (Glowing Circular Mic Sphere + 5 Metrics) */}
            {current.type === 'speaking' && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#00D6C5]">
                      Frase técnica a pronunciar
                    </p>
                    <p className="font-display text-xl font-bold text-[#101D32] dark:text-white">
                      “{current.targetEn}”
                    </p>
                    {current.phonetic && (
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-300">
                        {current.phonetic}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playClip(current.targetEn || '', 'normal')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Escuchar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playClip(current.targetEn || '', 'slow')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
                    >
                      <Turtle className="w-4 h-4 text-[#00D6C5]" aria-hidden="true" />
                      <span>0.7x</span>
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-[#244D68] flex flex-col items-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      disabled={isEvaluatingSpeech || status !== 'idle'}
                      onClick={startSpeakingRecording}
                      className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                        isEvaluatingSpeech || status !== 'idle'
                          ? 'bg-slate-200 dark:bg-[#101D32] text-slate-400 cursor-not-allowed'
                          : 'bg-gradient-to-br from-[#168BFF] to-[#00D6C5] text-white shadow-[0_10px_30px_rgba(0,214,197,0.35)] hover:scale-105 active:scale-95'
                      }`}
                      aria-label="Tocar para hablar en voz alta"
                    >
                      <Mic className="w-8 h-8" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopSpeakingRecording}
                      className="w-20 h-20 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center animate-mic-glow"
                      aria-label="Detener grabación"
                    >
                      <Square className="w-7 h-7 fill-current" aria-hidden="true" />
                    </button>
                  )}

                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono">
                    {isRecording
                      ? `Grabando ${recordSeconds}s · Toca para evaluar`
                      : isEvaluatingSpeech
                      ? 'Evaluando 5 métricas de pronunciación...'
                      : 'Tap to speak'}
                  </p>

                  {spokenTranscript && (
                    <div className="w-full bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Lo que escuchamos:
                        </span>
                        {overallSpeechScore !== null && (
                          <span className="font-mono text-xs font-bold text-[#00D6C5] tabular-nums">
                            Score: {overallSpeechScore}/100
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-[#101D32] dark:text-white">
                        “{spokenTranscript}”
                      </p>

                      {speakingEval && speakingEval.technicalTermsScore !== undefined && (
                        <div className="pt-2 border-t border-slate-200 dark:border-[#244D68] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {[
                            { label: 'Términos técnicos', val: speakingEval.technicalTermsScore },
                            { label: 'Claridad', val: speakingEval.clarityScore },
                            { label: 'Fluidez', val: speakingEval.fluencyScore },
                            { label: 'Entonación', val: speakingEval.intonationScore },
                            {
                              label: 'Comprensibilidad EE. UU.',
                              val: speakingEval.comprehensibilityScore,
                            },
                          ].map((m) => {
                            if (m.val === undefined) return null;
                            const pctVal = m.val > 0 && m.val <= 10 ? m.val * 10 : m.val;
                            return (
                              <div key={m.label} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-slate-600 dark:text-slate-300">
                                    {m.label}
                                  </span>
                                  <span className="font-mono font-bold text-[#101D32] dark:text-white tabular-nums">
                                    {pctVal}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-200 dark:bg-[#172B47] rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      pctVal >= 75 ? 'bg-[#00D6C5]' : 'bg-[#FFC857]'
                                    }`}
                                    style={{ width: `${pctVal}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {speakingError && (
                    <div className="w-full flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{speakingError}</span>
                    </div>
                  )}
                </div>

                {status === 'idle' && !isEvaluatingSpeech && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (manualSpeechInput.trim()) {
                        evaluateSpokenText(manualSpeechInput.trim());
                      }
                    }}
                    className="pt-3 border-t border-slate-200 dark:border-[#244D68] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={manualSpeechInput}
                      onChange={(e) => setManualSpeechInput(e.target.value)}
                      placeholder="¿Sin micrófono ahora? Escribe la frase aquí..."
                      className="flex-1 min-h-[42px] px-3 py-2 text-xs bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D6C5]"
                    />
                    <button
                      type="submit"
                      disabled={!manualSpeechInput.trim()}
                      className="min-h-[42px] px-3.5 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] disabled:opacity-40 rounded-xl shrink-0"
                    >
                      Evaluar
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* FILL BLANK */}
            {current.type === 'fill_blank' && current.sentenceWithBlank && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-display text-lg sm:text-xl font-semibold text-[#101D32] dark:text-white leading-relaxed">
                    {current.sentenceWithBlank.split('______').map((part, i, arr) => (
                      <span key={i}>
                        {part}
                        {i < arr.length - 1 && (
                          <span
                            className={`inline-block min-w-[100px] mx-1.5 px-3 py-0.5 text-center rounded-xl border font-bold ${
                              selectedOption
                                ? status === 'correct'
                                  ? 'bg-[#00D6C5]/20 border-[#00D6C5] text-[#00D6C5]'
                                  : status === 'wrong'
                                  ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                                  : 'bg-[#168BFF]/20 border-[#168BFF] text-[#168BFF] dark:text-sky-200'
                                : 'bg-slate-100 dark:bg-[#101D32] border-slate-300 dark:border-[#244D68] text-slate-400'
                            }`}
                          >
                            {selectedOption ?? '______'}
                          </span>
                        )}
                      </span>
                    ))}
                  </p>

                  {current.audioText && (
                    <button
                      type="button"
                      onClick={() => playClip(current.audioText!, 'normal')}
                      aria-label="Escuchar oración completa"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* COMPLETE CONVERSATION */}
            {current.type === 'complete_conversation' && current.dialogueTurns && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#00D6C5]">
                    Conversación en planta / junta
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const fullLine = current.dialogueTurns!
                          .map((t) => t.textEn)
                          .join('. ');
                        playClip(fullLine, 'normal');
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#168BFF] rounded-xl"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Oír diálogo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDialogueEs((v) => !v)}
                      className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 underline underline-offset-2"
                    >
                      {showDialogueEs ? 'Ocultar español' : 'Ver español'}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {current.dialogueTurns.map((turn, i) => (
                    <div
                      key={i}
                      className="bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5 space-y-1"
                    >
                      <p className="text-xs font-bold text-[#00D6C5]">{turn.speaker}</p>
                      <p className="text-[15px] sm:text-base font-medium text-[#101D32] dark:text-white leading-relaxed">
                        “{turn.textEn}”
                      </p>
                      {showDialogueEs && turn.textEs && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 pt-1">
                          {turn.textEs}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SPOT ERROR */}
            {current.type === 'spot_error' && current.errorSegments && (
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-5 sm:p-6 space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Toca el segmento con el error gramatical o técnico:
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  {current.errorSegments.map((seg) => {
                    const isSelected = selectedOption === seg.text;
                    const isCorrectSeg =
                      status !== 'idle' && seg.text === current.correctAnswer;
                    const isWrongSelected = status === 'wrong' && isSelected;

                    return (
                      <button
                        key={seg.id}
                        type="button"
                        disabled={status !== 'idle'}
                        onClick={() => setSelectedOption(seg.text)}
                        className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-[15px] sm:text-base font-semibold transition-all ${
                          isCorrectSeg
                            ? 'bg-[#00D6C5]/20 border-[#00D6C5] text-[#00D6C5]'
                            : isWrongSelected
                            ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                            : isSelected
                            ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#101D32] dark:text-white ring-2 ring-[#168BFF]/35'
                            : 'bg-slate-50 dark:bg-[#101D32] border-slate-200 dark:border-[#244D68] hover:border-[#00D6C5] text-[#101D32] dark:text-slate-100'
                        }`}
                      >
                        {seg.text}
                      </button>
                    );
                  })}
                </div>

                {status !== 'idle' && current.correctedSentenceEn && (
                  <div className="pt-3 border-t border-slate-200 dark:border-[#244D68] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-[#00D6C5]">
                        Oración corregida:
                      </span>
                      <p className="text-[15px] font-semibold text-[#101D32] dark:text-white">
                        “{current.correctedSentenceEn}”
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playClip(current.correctedSentenceEn!, 'normal')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#168BFF] rounded-xl"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Escuchar</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MULTIPLE CHOICE / LISTENING / FILL BLANK / CONVERSATION OPTIONS (A, B, C, D matching Screen #3) */}
            {(current.type === 'multiple_choice' ||
              current.type === 'listening' ||
              current.type === 'fill_blank' ||
              current.type === 'complete_conversation') &&
              current.options && (
                <div className="grid grid-cols-1 gap-3">
                  {current.options.map((opt, idx) => {
                    const isSelected = selectedOption === opt;
                    const isCorrectOpt = status !== 'idle' && opt === current.correctAnswer;
                    const isWrongSelected = status === 'wrong' && isSelected;
                    const letter = OPTION_LETTERS[idx] ?? String(idx + 1);

                    return (
                      <motion.button
                        key={opt}
                        type="button"
                        whileTap={status === 'idle' ? { scale: 0.985 } : undefined}
                        disabled={status !== 'idle'}
                        onClick={() => {
                          setSelectedOption(opt);
                          if (
                            current.type === 'multiple_choice' ||
                            current.type === 'fill_blank' ||
                            current.type === 'complete_conversation'
                          ) {
                            if (/^[A-Za-z0-9\s:/'’,.-]+$/.test(opt)) {
                              speakEnglish(opt, 1.0);
                            }
                          }
                        }}
                        className={`min-h-[58px] w-full text-left px-4 py-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-4 ${
                          isCorrectOpt
                            ? 'bg-emerald-50 dark:bg-[#0E3639] border-[#00D6C5] text-emerald-950 dark:text-white'
                            : isWrongSelected
                            ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-900 dark:text-rose-100'
                            : isSelected
                            ? 'bg-sky-50 dark:bg-[#1E3B63] border-[#168BFF] text-[#101D32] dark:text-white'
                            : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68] hover:border-[#168BFF] dark:hover:border-[#00D6C5]/70 text-[#101D32] dark:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span
                            className={`w-9 h-9 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-[#168BFF] text-white border-[#168BFF]'
                                : 'bg-slate-100 dark:bg-[#101D32] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#244D68]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-[15px] sm:text-base font-medium leading-snug">
                            {opt}
                          </span>
                        </div>
                        {isCorrectOpt && (
                          <CheckCircle2
                            className="w-5 h-5 text-[#00D6C5] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        {isWrongSelected && (
                          <AlertCircle
                            className="w-5 h-5 text-rose-500 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

            {/* WORD BANK */}
            {current.type === 'word_bank' && (
              <div className="space-y-4">
                <div className="min-h-[88px] bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4 flex flex-wrap items-center gap-2">
                  {selectedWordIndices.length === 0 ? (
                    <span className="text-sm text-slate-400">
                      Toca las palabras en orden para construir la frase en inglés...
                    </span>
                  ) : (
                    selectedWordIndices.map((bankIdx) => {
                      const token = shuffledBank[bankIdx];
                      if (!token) return null;
                      return (
                        <button
                          key={`placed-${bankIdx}`}
                          type="button"
                          disabled={status !== 'idle'}
                          onClick={() => toggleWordFromBank(bankIdx)}
                          className="min-h-[42px] px-3.5 py-2 text-sm font-semibold bg-[#168BFF]/15 text-[#101D32] dark:text-white border border-[#168BFF]/60 rounded-xl"
                        >
                          {token.word}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5 justify-center sm:justify-start">
                  {shuffledBank.map((token, bankIdx) => {
                    const isUsed = selectedWordIndices.includes(bankIdx);
                    return (
                      <button
                        key={`bank-${bankIdx}`}
                        type="button"
                        disabled={isUsed || status !== 'idle'}
                        onClick={() => toggleWordFromBank(bankIdx)}
                        className={`min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl border transition-all ${
                          isUsed
                            ? 'bg-slate-100 dark:bg-[#101D32] text-slate-300 dark:text-slate-600 border-slate-200 dark:border-[#1E3B58] cursor-default'
                            : 'bg-white dark:bg-[#172B47] text-[#101D32] dark:text-white border-slate-200 dark:border-[#244D68] hover:border-[#00D6C5]'
                        }`}
                      >
                        {token.word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MATCH PAIRS */}
            {current.type === 'match_pairs' && current.pairs && (
              <div className="space-y-4">
                {pairErrorMsg && (
                  <div className="flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{pairErrorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Inglés (toca para oír)
                    </p>
                    {shuffledLeftPairs.map((pair) => {
                      const isMatched = matchedPairIds.includes(pair.id);
                      const isSelected = selectedEnId === pair.id;
                      return (
                        <button
                          key={`en-${pair.id}`}
                          type="button"
                          disabled={isMatched || status !== 'idle'}
                          onClick={() => handlePairSelect('en', pair.id, pair.en)}
                          className={`min-h-[50px] w-full text-left px-4 py-3 rounded-xl border text-sm font-semibold transition-colors flex items-center justify-between gap-2 ${
                            isMatched
                              ? 'bg-[#00D6C5]/15 border-[#00D6C5] text-[#00D6C5] opacity-75'
                              : isSelected
                              ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#101D32] dark:text-white'
                              : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white'
                          }`}
                        >
                          <span>{pair.en}</span>
                          <Volume2 className="w-4 h-4 text-[#00D6C5] shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Español
                    </p>
                    {shuffledRightPairs.map((pair) => {
                      const isMatched = matchedPairIds.includes(pair.id);
                      const isSelected = selectedEsId === pair.id;
                      return (
                        <button
                          key={`es-${pair.id}`}
                          type="button"
                          disabled={isMatched || status !== 'idle'}
                          onClick={() => handlePairSelect('es', pair.id)}
                          className={`min-h-[50px] w-full text-left px-4 py-3 rounded-xl border text-sm font-semibold transition-colors ${
                            isMatched
                              ? 'bg-[#00D6C5]/15 border-[#00D6C5] text-[#00D6C5] opacity-75'
                              : isSelected
                              ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#101D32] dark:text-white'
                              : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white'
                          }`}
                        >
                          {pair.es}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* IMAGE MATCH */}
            {current.type === 'image_match' && current.imageItems && (
              <div className="space-y-4">
                {pairErrorMsg && (
                  <div className="flex items-center gap-2 text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3.5 py-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{pairErrorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      1. Selecciona un diagrama HVAC
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {shuffledImageVisuals.map((item) => {
                        const isMatched = matchedPairIds.includes(item.id);
                        const isSelected = selectedEsId === item.id;
                        return (
                          <button
                            key={`vis-${item.id}`}
                            type="button"
                            disabled={isMatched || status !== 'idle'}
                            onClick={() => handlePairSelect('es', item.id)}
                            className={`p-2.5 rounded-2xl border transition-all flex flex-col items-center gap-2 ${
                              isMatched
                                ? 'bg-[#00D6C5]/15 border-[#00D6C5] opacity-75'
                                : isSelected
                                ? 'bg-[#168BFF]/20 border-[#168BFF] ring-2 ring-[#168BFF]/40'
                                : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68]'
                            }`}
                          >
                            <HvacVisualCard visualKey={item.visualKey} compact />
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-200 text-center">
                              {isMatched ? item.es : 'Componente'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      2. Conecta con su nombre en inglés
                    </p>
                    <div className="space-y-2.5">
                      {shuffledImageWords.map((item) => {
                        const isMatched = matchedPairIds.includes(item.id);
                        const isSelected = selectedEnId === item.id;
                        return (
                          <button
                            key={`img-en-${item.id}`}
                            type="button"
                            disabled={isMatched || status !== 'idle'}
                            onClick={() => handlePairSelect('en', item.id, item.en)}
                            className={`min-h-[56px] w-full text-left px-4 py-3 rounded-xl border text-[15px] font-semibold transition-colors flex items-center justify-between gap-2 ${
                              isMatched
                                ? 'bg-[#00D6C5]/15 border-[#00D6C5] text-[#00D6C5] opacity-80'
                                : isSelected
                                ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#101D32] dark:text-white'
                                : 'bg-white dark:bg-[#172B47] border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white'
                            }`}
                          >
                            <span>{item.en}</span>
                            <Volume2 className="w-4 h-4 text-[#00D6C5] shrink-0" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Action & Immediate Feedback Bar matching Reference Screen #3 & #7 */}
      <footer
        className={`border-t px-4 sm:px-6 py-4 transition-colors ${
          status === 'correct'
            ? 'bg-emerald-50 dark:bg-[#0F3534] border-[#00D6C5]'
            : status === 'wrong'
            ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-500'
            : 'bg-white dark:bg-[#0D182A] border-slate-200 dark:border-[#244D68]/70'
        }`}
      >
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {status === 'idle' ? (
            <>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {current.type === 'match_pairs' || current.type === 'image_match'
                  ? 'Empareja todos los pares para completar.'
                  : current.type === 'speaking'
                  ? 'Presiona el micrófono y di la frase en inglés.'
                  : 'Selecciona tu respuesta y pulsa Check Answer.'}
              </p>

              <div className="flex items-center gap-3">
                {current.type === 'speaking' && (
                  <button
                    type="button"
                    disabled={isRecording || isEvaluatingSpeech || status !== 'idle'}
                    onClick={() => {
                      if (isRecording || isEvaluatingSpeech || status !== 'idle') return;
                      stopAllSpeech();
                      setStatus('correct');
                      setSpeakingEval({
                        status: 'almost',
                        overallScore: 0,
                        feedbackEs: 'Omitido sin pérdida de vida.',
                        tipEs: current.tipEs,
                        correctedEn: current.targetEn || current.correctAnswer,
                      });
                    }}
                    className="text-xs font-semibold text-slate-500 dark:text-slate-300 underline underline-offset-2 disabled:opacity-40"
                  >
                    Omitir por ahora
                  </button>
                )}

                {current.type !== 'match_pairs' &&
                  current.type !== 'image_match' &&
                  current.type !== 'speaking' && (
                    <button
                      type="button"
                      disabled={!canCheck}
                      onClick={handleCheck}
                      className={`min-h-[50px] w-full sm:w-auto px-7 py-3 text-sm font-bold rounded-2xl transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                        canCheck
                          ? 'bg-[#168BFF] hover:bg-[#0D7AE6] text-white shadow-[0_8px_24px_rgba(22,139,255,0.35)]'
                          : 'bg-slate-200 dark:bg-[#172B47] text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Check Answer
                    </button>
                  )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                {status === 'correct' ? (
                  <CheckCircle2
                    className="w-6 h-6 text-emerald-600 dark:text-[#00D6C5] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="w-6 h-6 text-rose-500 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-base font-bold ${
                        status === 'correct'
                          ? 'text-emerald-800 dark:text-[#00D6C5]'
                          : 'text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {status === 'correct' ? 'Correct!' : 'Respuesta esperada:'}
                    </span>
                    {status === 'wrong' && current.type !== 'match_pairs' && (
                      <span className="text-sm font-bold text-rose-900 dark:text-white">
                        {current.correctAnswer}
                      </span>
                    )}
                    {(current.audioText || current.targetEn) && (
                      <button
                        type="button"
                        onClick={() =>
                          playClip(current.audioText || current.targetEn || '', 'normal')
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#168BFF] dark:text-[#00D6C5] underline underline-offset-2"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Oír</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {speakingEval
                      ? `${speakingEval.feedbackEs} ${speakingEval.tipEs}`
                      : current.tipEs}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleContinue}
                className={`min-h-[50px] px-7 py-3 text-sm font-bold rounded-2xl transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                  status === 'correct'
                    ? 'bg-[#22C55E] hover:bg-[#16A34A] text-white shadow-[0_8px_22px_rgba(34,197,94,0.3)]'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                {index + 1 >= exercises.length ? 'Finalizar' : 'Continuar'}
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
