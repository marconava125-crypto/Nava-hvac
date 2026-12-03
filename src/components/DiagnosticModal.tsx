import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Mic,
  Square,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import { CefrLevel, SkillProfile } from '../types/learning';
import { postJsonSafe } from '../utils/api';
import {
  blobToBase64,
  getBestRecorderMimeType,
  LiveSpeechSession,
  speakNaturalAiOrLocal,
  startBrowserSpeechBackup,
  stopAllSpeech,
} from '../utils/audio';

interface DiagnosticModalProps {
  onComplete: (result: {
    cefrLevel: CefrLevel;
    skills: SkillProfile;
    xpEarned: number;
  }) => void;
  onClose: () => void;
}

interface ObjectiveQuestion {
  id: string;
  dimension: keyof SkillProfile;
  dimensionLabelEs: string;
  promptEs: string;
  contextTextEn?: string;
  audioText?: string;
  options: string[];
  correctAnswer: string;
}

const OBJECTIVE_QUESTIONS: ObjectiveQuestion[] = [
  {
    id: 'diag-listen',
    dimension: 'listening',
    dimensionLabelEs: 'Comprensión auditiva',
    promptEs:
      'Escucha el audio de una junta de manufactura y selecciona lo que se indicó:',
    audioText:
      'We moved the piping sub-assembly offline to cut main line cycle time by twenty-two percent.',
    options: [
      'Movieron el sub-ensamble de tubería fuera de línea para bajar 22% el tiempo ciclo.',
      'Detuvieron la línea principal por falta de tubería de cobre.',
      'Aumentaron el tiempo ciclo un 22% por una auditoría de calidad.',
      'Cambiaron el proveedor de gabinetes eléctricos.',
    ],
    correctAnswer:
      'Movieron el sub-ensamble de tubería fuera de línea para bajar 22% el tiempo ciclo.',
  },
  {
    id: 'diag-read',
    dimension: 'reading',
    dimensionLabelEs: 'Comprensión lectora',
    promptEs:
      'Lee este aviso de ingeniería (ECN) y elige la acción correcta para la línea:',
    contextTextEn:
      'ECN-408: Effective Monday, replace the 3/8-inch flare nut on condenser sub-assembly B with a brazed stub-out to eliminate field refrigerant leaks during pressure decay testing.',
    options: [
      'Sustituir la tuerca flare por una conexión soldada (brazed) para eliminar fugas.',
      'Eliminar la prueba de caída de presión a partir del lunes.',
      'Usar tuercas de 3/8 en todos los evaporadores desde el lunes.',
      'Devolver el sub-ensamble B al área de embarques.',
    ],
    correctAnswer:
      'Sustituir la tuerca flare por una conexión soldada (brazed) para eliminar fugas.',
  },
  {
    id: 'diag-grammar',
    dimension: 'grammar',
    dimensionLabelEs: 'Gramática aplicada',
    promptEs:
      'Elige la oración gramaticalmente correcta para reportar una acción iniciada hoy a las 6:00 a.m. que sigue en curso:',
    options: [
      'The scroll compressors have been leak-tested with nitrogen since 6 a.m.',
      'The scroll compressors has leak-testing with nitrogen since 6 a.m.',
      'The scroll compressors are leak-test with nitrogen since 6 a.m.',
      'The scroll compressors did leak-tested with nitrogen since 6 a.m.',
    ],
    correctAnswer:
      'The scroll compressors have been leak-tested with nitrogen since 6 a.m.',
  },
  {
    id: 'diag-hvac-vocab',
    dimension: 'technicalVocab',
    dimensionLabelEs: 'Vocabulario técnico HVAC',
    promptEs:
      'En una unidad HVAC, ¿qué proceso consiste en unir tubería de cobre con aporte metálico usando soplete y purga de nitrógeno para evitar óxido interno?',
    options: [
      'Brazing with nitrogen purge',
      'Refrigerant subcooling',
      'Lockout / Tagout (LOTO)',
      'Evaporator defrosting',
    ],
    correctAnswer: 'Brazing with nitrogen purge',
  },
  {
    id: 'diag-mfg-vocab',
    dimension: 'technicalVocab',
    dimensionLabelEs: 'Procesos y Sub-ensambles 3D',
    promptEs:
      'Cuando revisas el modelo 3D y la BOM para crear un sub-ensamble de cajas eléctricas antes de la línea final, ¿qué beneficio directo buscas?',
    options: [
      'Reduce bottleneck cycle time and simplify main-line assembly.',
      'Increase machine downtime and scrap rate on the feeder cell.',
      'Skip incoming quality control on electrical breakers.',
      'Delay New Product Introduction (NPI) sign-off.',
    ],
    correctAnswer: 'Reduce bottleneck cycle time and simplify main-line assembly.',
  },
  {
    id: 'diag-conv',
    dimension: 'conversation',
    dimensionLabelEs: 'Comunicación ejecutiva',
    promptEs:
      'Un gerente de EE. UU. pregunta: "Why did scrap spike on Station 4?" ¿Cuál es la respuesta más profesional?',
    options: [
      'We traced the root cause to an alignment fixture drift and already calibrated it.',
      'Station 4 is very bad today, maybe operators not happy.',
      'I no know why scrap is big, tomorrow we see.',
      'Because the machine make many bad pieces.',
    ],
    correctAnswer:
      'We traced the root cause to an alignment fixture drift and already calibrated it.',
  },
];

const SPEAKING_PROMPT_EN =
  'We pulled the piping and electrical box sub-assemblies offline to improve cycle time.';
const OPEN_EXPLAIN_PROMPT_EN =
  'Explain briefly in English how you analyze a 3D model to create sub-assemblies, or how you solve a recurring quality/cycle-time issue on your HVAC line.';

interface AssessmentResult {
  cefrLevel: CefrLevel;
  technicalExplanationScore: number;
  grammarScore: number;
  vocabularyScore: number;
  feedbackEs: string;
  improvedSampleEn: string;
  recommendedFocusEs: string;
}

export function DiagnosticModal({ onComplete, onClose }: DiagnosticModalProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [pronScore, setPronScore] = useState<number>(65);
  const [pronTranscript, setPronTranscript] = useState('');
  const [pronFeedbackEs, setPronFeedbackEs] = useState('');
  const [pronBusy, setPronBusy] = useState(false);

  const [openAnswer, setOpenAnswer] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [finalReport, setFinalReport] = useState<AssessmentResult | null>(null);
  const [computedSkills, setComputedSkills] = useState<SkillProfile | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const liveSpeechRef = useRef<LiveSpeechSession | null>(null);
  const micInitLockRef = useRef(false);
  const evalLockRef = useRef(false);
  const completeLockRef = useRef(false);
  const stepEpochRef = useRef(0);

  const totalInteractiveSteps = OBJECTIVE_QUESTIONS.length + 2;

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
    stepEpochRef.current += 1;
    micInitLockRef.current = false;
    setErrorMsg(null);
    const objQ = OBJECTIVE_QUESTIONS[step];
    if (objQ?.audioText) {
      const t = setTimeout(() => {
        speakNaturalAiOrLocal(objQ.audioText!, 'normal');
      }, 240);
      return () => clearTimeout(t);
    }
    if (step === OBJECTIVE_QUESTIONS.length) {
      const t = setTimeout(() => {
        speakNaturalAiOrLocal(SPEAKING_PROMPT_EN, 'normal');
      }, 240);
      return () => clearTimeout(t);
    }
  }, [step]);

  const computeObjectiveStats = () => {
    let correct = 0;
    const byDim: Partial<Record<keyof SkillProfile, number[]>> = {};

    for (const q of OBJECTIVE_QUESTIONS) {
      const hit = answers[q.id] === q.correctAnswer ? 1 : 0;
      correct += hit;
      const arr = byDim[q.dimension] ?? [];
      arr.push(hit);
      byDim[q.dimension] = arr;
    }

    const pct = Math.round((correct / OBJECTIVE_QUESTIONS.length) * 100);
    const dimPct = (dim: keyof SkillProfile, fallback: number) => {
      const arr = byDim[dim];
      if (!arr || arr.length === 0) return fallback;
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      return Math.round(35 + avg * 60);
    };

    return {
      objectivePct: pct,
      listening: dimPct('listening', 55),
      reading: dimPct('reading', 60),
      grammar: dimPct('grammar', 50),
      technicalVocab: dimPct('technicalVocab', 55),
      conversation: dimPct('conversation', 50),
    };
  };

  const startMicForStep = async (mode: 'pronunciation' | 'open') => {
    if (
      micInitLockRef.current ||
      isRecording ||
      pronBusy ||
      isTranscribing ||
      isEvaluating
    ) {
      return;
    }
    micInitLockRef.current = true;
    const epochSnapshot = stepEpochRef.current;
    setErrorMsg(null);
    stopAllSpeech();

    if (!navigator?.mediaDevices?.getUserMedia) {
      micInitLockRef.current = false;
      setErrorMsg('No se detectó micrófono disponible. Puedes escribir abajo.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (epochSnapshot !== stepEpochRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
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
        streamRef.current = null;

        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 100 && !browserBackupText) {
          setErrorMsg('No detectamos audio claro. Intenta hablar más cerca del micrófono.');
          return;
        }

        try {
          if (mode === 'pronunciation') setPronBusy(true);
          else setIsTranscribing(true);

          let serverTranscript = '';
          if (blob.size >= 100) {
            try {
              const audioBase64 = await blobToBase64(blob);
              const { ok: trOk, data: trData } = await postJsonSafe<{
                transcript?: string;
              }>(
                '/api/speaking/transcribe',
                {
                  audioBase64,
                  mimeType: blob.type || mimeType || 'audio/mp4',
                },
                'No se pudo transcribir el audio.',
                25000
              );
              if (trOk && typeof trData.transcript === 'string') {
                serverTranscript = trData.transcript.trim();
              } else if (!browserBackupText) {
                throw new Error(trData.error || 'No se pudo transcribir el audio.');
              }
            } catch (trErr) {
              if (!browserBackupText) {
                throw trErr;
              }
            }
          }

          const transcript = serverTranscript || browserBackupText;
          if (!transcript) {
            throw new Error(
              'No se escucharon palabras claras. Intenta hablar un poco más fuerte.'
            );
          }

          if (mode === 'pronunciation') {
            setPronTranscript(transcript);
            const { ok: evOk, data: evData } = await postJsonSafe<{
              overallScore?: number;
              feedbackEs?: string;
            }>(
              '/api/speaking/evaluate',
              {
                targetEn: SPEAKING_PROMPT_EN,
                spokenText: transcript,
                contextEs: 'Diagnóstico inicial de pronunciación técnica HVAC.',
              },
              'No se pudo evaluar la pronunciación.',
              25000
            );
            if (!evOk) {
              throw new Error(evData.error || 'No se pudo evaluar la pronunciación.');
            }
            setPronScore(evData.overallScore ?? 75);
            setPronFeedbackEs(evData.feedbackEs ?? 'Pronunciación registrada.');
          } else {
            setOpenAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Error al procesar audio.');
        } finally {
          setPronBusy(false);
          setIsTranscribing(false);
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
          if (s >= 24) {
            stopMicRecording();
            return 25;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg('Permiso de micrófono denegado. Puedes escribir tu respuesta.');
    } finally {
      micInitLockRef.current = false;
    }
  };

  const stopMicRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const runFinalDiagnosticEvaluation = async (useLocalFallback = false) => {
    if (evalLockRef.current || isEvaluating) return;
    evalLockRef.current = true;
    const obj = computeObjectiveStats();
    const answerToSend =
      openAnswer.trim() ||
      'In my process engineering role, I review 3D models to extract piping and electrical box sub-assemblies and monitor cycle time.';

    setIsEvaluating(true);
    setErrorMsg(null);

    const buildFallback = (): AssessmentResult => {
      const avg = Math.round((obj.objectivePct + pronScore) / 2);
      const cefr: CefrLevel =
        avg >= 90 ? 'C1' : avg >= 75 ? 'B2' : avg >= 55 ? 'B1' : avg >= 38 ? 'A2' : 'A1';
      return {
        cefrLevel: cefr,
        technicalExplanationScore: Math.max(45, Math.min(88, avg)),
        grammarScore: obj.grammar,
        vocabularyScore: obj.technicalVocab,
        feedbackEs:
          'Diagnóstico calculado con tus respuestas objetivas y pronunciación. Tienes buena base técnica; enfócate en estructurar causa raíz y presentar mejoras de ciclo en juntas.',
        improvedSampleEn:
          'After reviewing the 3D CAD model and BOM, we moved the piping and electrical enclosure sub-assemblies to a feeder cell to cut main-line cycle time.',
        recommendedFocusEs:
          'Módulo 3 (Sub-ensambles 3D y Cycle Time) + Simulador de Juntas con Gerencia EE. UU.',
      };
    };

    try {
      let report: AssessmentResult;
      if (useLocalFallback) {
        report = buildFallback();
      } else {
        const { ok, data } = await postJsonSafe<{
          cefrLevel: CefrLevel;
          technicalExplanationScore: number;
          grammarScore: number;
          vocabularyScore: number;
          feedbackEs: string;
          improvedSampleEn: string;
          recommendedFocusEs: string;
        }>(
          '/api/assessment/evaluate',
          {
            promptEn: OPEN_EXPLAIN_PROMPT_EN,
            answerText: answerToSend,
            objectiveScorePct: obj.objectivePct,
          },
          'No se pudo completar la evaluación con IA.',
          30000
        );
        if (!ok) {
          throw new Error(data.error || 'No se pudo completar la evaluación con IA.');
        }
        const validLevels: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
        report = {
          cefrLevel: validLevels.includes(data.cefrLevel) ? data.cefrLevel : 'B1',
          technicalExplanationScore: Number(data.technicalExplanationScore) || 65,
          grammarScore: Number(data.grammarScore) || obj.grammar,
          vocabularyScore: Number(data.vocabularyScore) || obj.technicalVocab,
          feedbackEs: data.feedbackEs,
          improvedSampleEn: data.improvedSampleEn,
          recommendedFocusEs: data.recommendedFocusEs,
        };
      }

      const skills: SkillProfile = {
        listening: obj.listening,
        reading: obj.reading,
        grammar: Math.round((obj.grammar + report.grammarScore) / 2),
        technicalVocab: Math.round((obj.technicalVocab + report.vocabularyScore) / 2),
        pronunciation: pronScore,
        conversation: obj.conversation,
        technicalExplanation: report.technicalExplanationScore,
      };

      setFinalReport(report);
      setComputedSkills(skills);
      setStep(8);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} Puedes reintentar o usar cálculo estimado local.`
          : 'No se pudo conectar con la evaluación IA.'
      );
    } finally {
      evalLockRef.current = false;
      setIsEvaluating(false);
    }
  };

  const progressPct = Math.round(
    (Math.min(step, totalInteractiveSteps) / totalInteractiveSteps) * 100
  );

  const currentObj = OBJECTIVE_QUESTIONS[step];

  return (
    <div className="fixed inset-0 z-50 bg-[#07111E]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <header className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Evaluación inteligente MCER (A1–C2) · Ingeniería HVAC
            </p>
            <h2 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
              {step < 8
                ? 'Diagnóstico de Nivel Técnico y Conversacional'
                : 'Tu Perfil Inicial Calibrado'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diagnóstico"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-slate-500 dark:text-slate-400 hover:text-[#0B172A] dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Progress Bar */}
        {step < 8 && (
          <div className="px-5 sm:px-6 pt-3 pb-1 flex items-center gap-3">
            <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              Paso {step + 1}/{totalInteractiveSteps}
            </span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="flex items-start gap-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Steps 0..5: Objective Questions */}
          {currentObj && (
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Dimensión: {currentObj.dimensionLabelEs}
              </p>
              <h3 className="font-display text-lg font-bold text-[#0B172A] dark:text-white text-balance">
                {currentObj.promptEs}
              </h3>

              {currentObj.contextTextEn && (
                <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                  {currentObj.contextTextEn}
                </div>
              )}

              {currentObj.audioText && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(currentObj.audioText!, 'normal')}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Escuchar audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(currentObj.audioText!, 'slow')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#07111E] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Turtle className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>0.7x</span>
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {currentObj.options.map((opt, idx) => {
                  const isSelected = answers[currentObj.id] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentObj.id]: opt }))
                      }
                      className={`w-full min-h-[52px] text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center gap-3 ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-[#0B172A] dark:text-white'
                          : 'bg-white dark:bg-[#07111E] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-semibold flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? 'bg-[#0B172A] dark:bg-sky-600 text-white border-[#0B172A] dark:border-sky-500'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-sm font-medium">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 6: Pronunciation Calibration */}
          {step === 6 && (
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Dimensión: Pronunciación técnica
              </p>
              <h3 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
                Lee esta frase técnica en voz alta para calibrar tu claridad oral:
              </h3>

              <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <p className="font-display text-lg font-semibold text-[#0B172A] dark:text-white">
                  “{SPEAKING_PROMPT_EN}”
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(SPEAKING_PROMPT_EN, 'normal')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Modelo de audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(SPEAKING_PROMPT_EN, 'slow')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                  >
                    <Turtle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>0.7x</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 py-2">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={pronBusy}
                    onClick={() => startMicForStep('pronunciation')}
                    className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl transition-colors"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {pronBusy
                        ? 'Evaluando pronunciación...'
                        : 'Grabar frase con micrófono'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopMicRecording}
                    className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
                  >
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      Detener ({recordSeconds}s)
                    </span>
                  </button>
                )}

                {pronTranscript && (
                  <div className="w-full bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-teal-900 dark:text-teal-300">
                        Transcripción detectada
                      </span>
                      <span className="font-mono font-bold text-teal-800 dark:text-teal-200 tabular-nums">
                        {pronScore}/100
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#0B172A] dark:text-white">
                      “{pronTranscript}”
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {pronFeedbackEs}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 7: Open-ended Technical Explanation */}
          {step === 7 && (
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Dimensión: Explicación de problemas técnicos (IA)
              </p>
              <h3 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
                Explica en inglés cómo resuelves un problema de proceso o revisas un modelo 3D en tu planta
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Puedes dictarlo con micrófono o escribir 2–4 oraciones en inglés (por ejemplo: cómo separas sub-ensambles de tubería/cajas eléctricas del 3D, o cómo analizas un cuello de botella / fuga).
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={isTranscribing || isEvaluating}
                    onClick={() => startMicForStep('open')}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl"
                  >
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isTranscribing ? 'Transcribiendo voz...' : 'Dictar en inglés'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopMicRecording}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      Detener ({recordSeconds}s)
                    </span>
                  </button>
                )}
              </div>

              <textarea
                rows={4}
                value={openAnswer}
                onChange={(e) => setOpenAnswer(e.target.value)}
                placeholder="Example: When I receive a new 3D model, I review the BOM and move piping and electrical box sub-assemblies to an offline station to reduce line cycle time..."
                className="w-full px-4 py-3 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
              />

              {errorMsg && (
                <button
                  type="button"
                  onClick={() => runFinalDiagnosticEvaluation(true)}
                  className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 underline underline-offset-2"
                >
                  Continuar con cálculo estimado local sin IA
                </button>
              )}
            </div>
          )}

          {/* Step 8: Final Calibrated Report */}
          {step === 8 && finalReport && computedSkills && (
            <div className="space-y-5 animate-subtle-pop">
              <div className="bg-linear-to-br from-[#0B172A] via-[#102642] to-[#0D4C5C] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-sky-200">Nivel MCER Calibrado</p>
                  <p className="font-display text-3xl font-bold tracking-tight tabular-nums">
                    Nivel {finalReport.cefrLevel}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
                  <Award className="w-5 h-5" aria-hidden="true" />
                  <span>+40 XP por completar diagnóstico</span>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Análisis del evaluador
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {finalReport.feedbackEs}
                </p>
                <p className="text-xs font-medium text-sky-800 dark:text-sky-300 pt-1">
                  Foco recomendado: {finalReport.recommendedFocusEs}
                </p>
              </div>

              <div className="bg-white dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Ejemplo ejecutivo sugerido para tu perfil
                  </span>
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(finalReport.improvedSampleEn, 'normal')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Escuchar</span>
                  </button>
                </div>
                <p className="text-sm font-medium text-[#0B172A] dark:text-white">
                  “{finalReport.improvedSampleEn}”
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Comprensión auditiva', val: computedSkills.listening },
                  { label: 'Comprensión lectora', val: computedSkills.reading },
                  { label: 'Gramática aplicada', val: computedSkills.grammar },
                  { label: 'Vocabulario técnico HVAC', val: computedSkills.technicalVocab },
                  { label: 'Pronunciación', val: computedSkills.pronunciation },
                  { label: 'Conversación laboral', val: computedSkills.conversation },
                  { label: 'Explicación técnica', val: computedSkills.technicalExplanation },
                ].map((s) => (
                  <div key={s.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{s.label}</span>
                      <span className="font-mono font-semibold text-[#0B172A] dark:text-white tabular-nums">
                        {s.val}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 dark:bg-teal-500 rounded-full"
                        style={{ width: `${s.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#07111E] flex items-center justify-between gap-4">
          {step < OBJECTIVE_QUESTIONS.length && (
            <>
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep(Math.max(0, step - 1))}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={!answers[currentObj.id]}
                onClick={() =>
                  setStep(Math.min(OBJECTIVE_QUESTIONS.length, step + 1))
                }
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 rounded-xl transition-colors"
              >
                <span>Siguiente</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          {step === 6 && (
            <>
              <button
                type="button"
                onClick={() => setStep(7)}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0B172A] dark:hover:text-white underline underline-offset-2"
              >
                No puedo hablar ahora (saltar voz)
              </button>
              <button
                type="button"
                disabled={pronBusy || isRecording}
                onClick={() => setStep(7)}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl transition-colors"
              >
                <span>Continuar al paso final</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          {step === 7 && (
            <>
              <button
                type="button"
                onClick={() => setStep(6)}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={isEvaluating || isRecording || isTranscribing}
                onClick={() => runFinalDiagnosticEvaluation(false)}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isEvaluating ? 'Calibrando nivel MCER...' : 'Evaluar diagnóstico con IA'}
                </span>
              </button>
            </>
          )}

          {step === 8 && finalReport && computedSkills && (
            <button
              type="button"
              onClick={() => {
                if (completeLockRef.current) return;
                completeLockRef.current = true;
                onComplete({
                  cefrLevel: finalReport.cefrLevel,
                  skills: computedSkills,
                  xpEarned: 40,
                });
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors"
            >
              <span>Guardar nivel {finalReport.cefrLevel} y adaptar mi ruta</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
