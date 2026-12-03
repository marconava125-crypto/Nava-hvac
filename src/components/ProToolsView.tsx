import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Headphones,
  History,
  Languages,
  Mail,
  Mic,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { getAllExercises } from '../data/curriculum';
import { DailyPlanBlocks, Lesson, UserProgress } from '../types/learning';
import { postJsonSafe } from '../utils/api';
import { speakNaturalAiOrLocal, TtsVoiceOptions } from '../utils/audio';

export type ProToolTab = 'email' | 'translator' | 'listening' | 'mistakes';

interface ProToolsViewProps {
  progress: UserProgress;
  initialTab?: ProToolTab;
  onLaunchCustomLesson: (lesson: Lesson, isRecovery?: boolean) => void;
  onCompleteDailyBlock: (block: keyof DailyPlanBlocks) => void;
  onEarnXp: (amount: number) => void;
}

interface EmailResult {
  subject: string;
  bodyEn: string;
  bodyEs: string;
  keyPhrases: string[];
}

interface TranslateResult {
  everydayEn: string;
  technicalEn: string;
  executiveEn: string;
  noteEs: string;
}

interface ListeningClip {
  id: string;
  titleEs: string;
  accentLabelEs: string;
  voiceOptions: TtsVoiceOptions;
  rate: 'normal' | 'slow';
  transcriptEn: string;
  questionEs: string;
  options: string[];
  correctAnswer: string;
}

const LISTENING_CLIPS: ListeningClip[] = [
  {
    id: 'clip-1',
    titleEs: 'Revisión de BOM y Sub-ensamble 3D',
    accentLabelEs: 'EE. UU. Medio Oeste (Voz Kore)',
    voiceOptions: { voiceName: 'Kore', accentStyle: 'us_midwest' },
    rate: 'normal',
    transcriptEn:
      'Looking at the 3D assembly model, if we separate the copper suction manifold and the electrical enclosure into an offline feeder cell, our main line takt time drops below four minutes.',
    questionEs: '¿Qué propone el ingeniero estadounidense respecto al modelo 3D?',
    options: [
      'Separar el manifold de succión y la caja eléctrica a una celda previa para bajar el takt time debajo de 4 min.',
      'Eliminar el manifold de cobre de la lista de materiales (BOM).',
      'Aumentar el takt time de la línea principal a cuatro minutos.',
      'Contratar un proveedor externo para probar compresores.',
    ],
    correctAnswer:
      'Separar el manifold de succión y la caja eléctrica a una celda previa para bajar el takt time debajo de 4 min.',
  },
  {
    id: 'clip-2',
    titleEs: 'Junta con Gerente de Planta EE. UU.',
    accentLabelEs: 'EE. UU. Ritmo Ejecutivo Rápido (Voz Fenrir)',
    voiceOptions: { voiceName: 'Fenrir', accentStyle: 'us_fast' },
    rate: 'normal',
    transcriptEn:
      'We have a customer plant visit Thursday morning. Make sure the SMED changeover audit sheet and the 5 Whys corrective action for brazing leaks are posted on the line board.',
    questionEs:
      '¿Qué debe estar publicado en el tablero de la línea antes del jueves?',
    options: [
      'La hoja de auditoría SMED y la acción correctiva 5 Whys para fugas de brazing.',
      'El presupuesto anual de mantenimiento preventivo.',
      'La lista de asistencia de operadores del turno nocturno.',
      'El manual de embarques de exportación.',
    ],
    correctAnswer:
      'La hoja de auditoría SMED y la acción correctiva 5 Whys para fugas de brazing.',
  },
  {
    id: 'clip-3',
    titleEs: 'Auditoría de Calidad Internacional (8D)',
    accentLabelEs: 'Internacional / Técnico (Voz Charon)',
    voiceOptions: { voiceName: 'Charon', accentStyle: 'british_intl' },
    rate: 'normal',
    transcriptEn:
      'Before closing this customer complaint, we need validation data proving the nitrogen purge pressure eliminated internal scale inside the evaporator heat exchanger.',
    questionEs: '¿Qué evidencia exige el auditor para cerrar la queja del cliente?',
    options: [
      'Datos de validación de que la presión de purga de nitrógeno eliminó el óxido interno.',
      'Cambiar el refrigerante R-410A por agua helada.',
      'Reemplazar todos los ventiladores del condensador.',
      'Reducir el tiempo de prueba de caída de presión a 5 segundos.',
    ],
    correctAnswer:
      'Datos de validación de que la presión de purga de nitrógeno eliminó el óxido interno.',
  },
  {
    id: 'clip-4',
    titleEs: 'Entrenamiento de Voz Clara (NPI)',
    accentLabelEs: 'EE. UU. Articulación Clara (Voz Zephyr)',
    voiceOptions: { voiceName: 'Zephyr', accentStyle: 'slow_clear' },
    rate: 'slow',
    transcriptEn:
      'Production readiness requires signed standard work instructions, verified torque specs on the electrical terminal blocks, and full operator sign-off before pilot run.',
    questionEs:
      '¿Qué requiere la liberación de producción (Production Readiness) antes de la corrida piloto?',
    options: [
      'Instrucciones estándar firmadas, torque verificado en clemas eléctricas y firma de operadores.',
      'Cancelar las pruebas eléctricas hasta después del lanzamiento.',
      'Mover la línea piloto al almacén de producto terminado.',
      'Eliminar el riel DIN de la caja eléctrica.',
    ],
    correctAnswer:
      'Instrucciones estándar firmadas, torque verificado en clemas eléctricas y firma de operadores.',
  },
];

export function ProToolsView({
  progress,
  initialTab = 'email',
  onLaunchCustomLesson,
  onCompleteDailyBlock,
  onEarnXp,
}: ProToolsViewProps) {
  const [tab, setTab] = useState<ProToolTab>(initialTab);

  // Email generator state
  const [emailPurpose, setEmailPurpose] = useState('Actualización NPI / Lanzamiento');
  const [emailRecipient, setEmailRecipient] = useState('Gerente de Planta (EE. UU.)');
  const [emailTone, setEmailTone] = useState('Ejecutivo y directo');
  const [emailDetails, setEmailDetails] = useState(
    'Revisamos el 3D del nuevo chiller y recomendamos armar los sub-ensambles de tubería y cajas eléctricas en una celda previa para bajar el cycle time en 18% antes del pilot run.'
  );
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailResult, setEmailResult] = useState<EmailResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Translator state
  const [textEs, setTextEs] = useState(
    'Revisé el 3D y conviene armar las cajas eléctricas y tramos de tubería como sub-ensamble para acelerar la línea.'
  );
  const [transLoading, setTransLoading] = useState(false);
  const [transError, setTransError] = useState<string | null>(null);
  const [transResult, setTransResult] = useState<TranslateResult | null>(null);

  // Listening Lab state
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [selectedClipOption, setSelectedClipOption] = useState<string | null>(null);
  const [clipStatus, setClipStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showClipTranscript, setShowClipTranscript] = useState(false);
  const [completedClips, setCompletedClips] = useState<string[]>([]);

  // Mistakes search
  const [mistakeFilter, setMistakeFilter] = useState<string>('Todos');

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleGenerateEmail = async () => {
    if (!emailDetails.trim() || emailLoading) return;
    setEmailLoading(true);
    setEmailError(null);
    try {
      const { ok, data } = await postJsonSafe<EmailResult>(
        '/api/tools/email',
        {
          purpose: emailPurpose,
          recipient: emailRecipient,
          tone: emailTone,
          details: emailDetails.trim(),
        },
        'No se pudo generar el correo.'
      );
      if (!ok) throw new Error(data.error || 'No se pudo generar el correo.');
      setEmailResult(data);
      onEarnXp(10);
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Error generando correo.');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleTranslate = async () => {
    if (!textEs.trim() || transLoading) return;
    setTransLoading(true);
    setTransError(null);
    try {
      const { ok, data } = await postJsonSafe<TranslateResult>(
        '/api/tools/translate',
        { textEs: textEs.trim() },
        'No se pudo traducir la frase.'
      );
      if (!ok) throw new Error(data.error || 'No se pudo traducir la frase.');
      setTransResult(data);
      onEarnXp(5);
    } catch (err) {
      setTransError(
        err instanceof Error ? err.message : 'Error en traductor técnico.'
      );
    } finally {
      setTransLoading(false);
    }
  };

  const activeClip = LISTENING_CLIPS[activeClipIdx];

  const handleCheckClip = () => {
    if (!selectedClipOption || clipStatus === 'correct') return;
    if (selectedClipOption === activeClip.correctAnswer) {
      setClipStatus('correct');
      if (!completedClips.includes(activeClip.id)) {
        setCompletedClips((prev) =>
          prev.includes(activeClip.id) ? prev : [...prev, activeClip.id]
        );
        onEarnXp(10);
      }
      onCompleteDailyBlock('listening5m');
    } else {
      setClipStatus('wrong');
    }
  };

  const launchWeakPractice = () => {
    const all = getAllExercises();
    const weakPool = all.filter((ex) => progress.weakExerciseIds.includes(ex.id));
    const pool = (weakPool.length > 0 ? weakPool : all.slice(0, 5)).slice(0, 5);
    onLaunchCustomLesson({
      id: 'adaptive-eval-5m',
      unitId: 'adaptive',
      number: 'Evaluación',
      titleEs: 'Mini-Evaluación Adaptativa (5 min)',
      titleEn: 'Adaptive Skill Check',
      focusEs: 'Ejercicios enfocados en tus puntos débiles y vocabulario HVAC',
      xpReward: 20,
      exercises: pool,
    });
  };

  const launchMistakeDrill = (correctedEn: string, explanationEs: string) => {
    onLaunchCustomLesson({
      id: `mistake-drill-${Date.now()}`,
      unitId: 'mistake-drill',
      number: 'Corrección',
      titleEs: 'Práctica de Corrección Oral',
      titleEn: 'Targeted Correction Drill',
      focusEs: 'Repite la forma natural en voz alta para fijarla en memoria',
      xpReward: 10,
      exercises: [
        {
          id: `md-${Date.now()}`,
          type: 'speaking',
          skillFocus: 'pronunciation',
          promptEs: 'Pronuncia la versión corregida y profesional en inglés:',
          targetEn: correctedEn,
          audioText: correctedEn,
          correctAnswer: correctedEn,
          tipEs: explanationEs,
        },
      ],
    });
  };

  const filteredMistakes = progress.mistakeHistory.filter(
    (m) => mistakeFilter === 'Todos' || m.source === mistakeFilter
  );

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <section className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="font-display text-2xl font-bold text-[#0B172A] dark:text-white">
              Taller Pro de Comunicación HVAC
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Herramientas reales de trabajo: redacta correos a EE. UU., traduce por nivel de formalidad, entrena tu oído con distintos acentos y repasa tus errores.
            </p>
          </div>

          <button
            type="button"
            onClick={launchWeakPractice}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Mini-evaluación adaptativa (5 min)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {[
            { id: 'email' as const, label: 'Correos HVAC', icon: Mail },
            { id: 'translator' as const, label: 'Traductor 3 Registros', icon: Languages },
            { id: 'listening' as const, label: 'Lab de Acentos', icon: Headphones },
            {
              id: 'mistakes' as const,
              label: `Historial de Errores (${progress.mistakeHistory.length})`,
              icon: History,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B172A] dark:bg-sky-600 text-white border-[#0B172A] dark:border-sky-500'
                    : 'bg-white dark:bg-[#07111E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: Email Generator */}
      {tab === 'email' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0B172A] dark:text-white">
              Configurar correo corporativo
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Propósito
                </label>
                <select
                  value={emailPurpose}
                  onChange={(e) => setEmailPurpose(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option>Actualización NPI / Lanzamiento</option>
                  <option>Propuesta de Sub-ensambles 3D y Cycle Time</option>
                  <option>Reducción de Setup (SMED)</option>
                  <option>Reporte 8D / Queja de Cliente</option>
                  <option>Aviso de Cambio de Ingeniería (ECN)</option>
                  <option>Escalamiento de Calidad / Fugas en Brazing</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Destinatario
                </label>
                <select
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option>Gerente de Planta (EE. UU.)</option>
                  <option>Equipo de Ingeniería y Diseño 3D</option>
                  <option>Equipo de Calidad y Cliente</option>
                  <option>Líderes de Producción y Planeación</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tono
                </label>
                <select
                  value={emailTone}
                  onChange={(e) => setEmailTone(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option>Ejecutivo y directo</option>
                  <option>Técnico detallado</option>
                  <option>Diplomático ante cliente</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Puntos clave (en español o inglés)
                </label>
                <textarea
                  rows={4}
                  value={emailDetails}
                  onChange={(e) => setEmailDetails(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Ejemplo 3D / Tubería',
                    text: 'Al revisar el 3D vimos que pre-ensamblar los tramos de tubería y las cajas eléctricas en una celda auxiliar reduce el cuello de botella de la línea final.',
                  },
                  {
                    label: 'Ejemplo Fuga / 5 Whys',
                    text: 'Contuvimos el lote con fuga en soldadura de condensador. El análisis 5 Whys mostró variación en purga de nitrógeno; ya actualizamos el Standard Work.',
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setEmailDetails(preset.text)}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {emailError && (
              <div className="flex items-start gap-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl p-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{emailError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={emailLoading || !emailDetails.trim()}
              onClick={handleGenerateEmail}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {emailLoading
                  ? 'Redactando en inglés...'
                  : 'Generar correo profesional (+10 XP)'}
              </span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            {!emailResult ? (
              <div className="py-12 text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
                <Mail className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
                <p>
                  Configura los puntos clave a la izquierda y genera un correo listo para enviar a tu equipo de EE. UU.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Asunto (Subject)
                    </p>
                    <p className="font-display text-base font-bold text-[#0B172A] dark:text-white">
                      {emailResult.subject}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakNaturalAiOrLocal(emailResult.bodyEn, 'normal')}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-xl"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Escuchar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'email',
                          `Subject: ${emailResult.subject}\n\n${emailResult.bodyEn}`
                        )
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copiedId === 'email' ? 'Copiado' : 'Copiar inglés'}</span>
                    </button>
                  </div>
                </div>

                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  {emailResult.bodyEn}
                </pre>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Traducción de referencia
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {emailResult.bodyEs}
                  </p>
                </div>

                {emailResult.keyPhrases?.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Frases clave corporativas aprendidas:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {emailResult.keyPhrases.map((kp) => (
                        <li key={kp}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 3-Register Technical Translator */}
      {tab === 'translator' && (
        <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
              Traductor de 3 Registros (Piso · Ingeniería · Gerencia EE. UU.)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Escribe cómo lo dirías en español y obtén al instante cómo decirlo en piso, en una junta técnica de ingeniería o frente a un director estadounidense.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              'Revisé el 3D y conviene armar las cajas eléctricas y tuberías en una celda previa.',
              'El cambio de modelo está tomando 45 minutos; vamos a aplicar SMED.',
              'Encontramos una fuga en la soldadura del evaporador por falta de nitrógeno.',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setTextEs(sample)}
                className="min-h-[38px] px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-left"
              >
                {sample}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={textEs}
              onChange={(e) => setTextEs(e.target.value)}
              placeholder="Escribe tu frase en español..."
              className="flex-1 min-w-0 min-h-[46px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="button"
              disabled={transLoading || !textEs.trim()}
              onClick={handleTranslate}
              className="min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl whitespace-nowrap shrink-0"
            >
              {transLoading ? 'Traduciendo...' : 'Traducir a 3 niveles'}
            </button>
          </div>

          {transError && (
            <div className="flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{transError}</span>
            </div>
          )}

          {transResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    id: 'ev',
                    title: '1. Cotidiano en Planta',
                    sub: 'Con operadores y técnicos',
                    text: transResult.everydayEn,
                  },
                  {
                    id: 'tech',
                    title: '2. Técnico HVAC / Ingeniería',
                    sub: 'En juntas de proceso y 3D',
                    text: transResult.technicalEn,
                  },
                  {
                    id: 'exec',
                    title: '3. Gerencial / Cliente EE. UU.',
                    sub: 'Reportes y presentaciones',
                    text: transResult.executiveEn,
                  },
                ].map((reg) => (
                  <div
                    key={reg.id}
                    className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-[#0B172A] dark:text-white">
                        {reg.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {reg.sub}
                      </p>
                      <p className="text-sm font-medium text-[#0B172A] dark:text-slate-100 pt-1">
                        “{reg.text}”
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => speakNaturalAiOrLocal(reg.text, 'normal')}
                        className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Oír</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(reg.id, reg.text)}
                        className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white ml-auto"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copiedId === reg.id ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 bg-sky-50/70 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-xl px-4 py-2.5">
                <strong>Nota de uso:</strong> {transResult.noteEs}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Multi-Accent Listening Lab */}
      {tab === 'listening' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Elige un audio real de planta ({completedClips.length}/{LISTENING_CLIPS.length}{' '}
              completados)
            </p>
            {LISTENING_CLIPS.map((clip, idx) => {
              const active = idx === activeClipIdx;
              const done = completedClips.includes(clip.id);
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => {
                    setActiveClipIdx(idx);
                    setSelectedClipOption(null);
                    setClipStatus('idle');
                    setShowClipTranscript(false);
                  }}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors ${
                    active
                      ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-500'
                      : 'bg-white dark:bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-200 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0B172A] dark:text-white">
                      {clip.titleEs}
                    </span>
                    {done && (
                      <CheckCircle2
                        className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {clip.accentLabelEs}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                  {activeClip.accentLabelEs}
                </p>
                <h2 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
                  {activeClip.titleEs}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speakNaturalAiOrLocal(
                      activeClip.transcriptEn,
                      activeClip.rate,
                      undefined,
                      activeClip.voiceOptions
                    )
                  }
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Reproducir audio</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speakNaturalAiOrLocal(
                      activeClip.transcriptEn,
                      'slow',
                      undefined,
                      activeClip.voiceOptions
                    )
                  }
                  className="min-h-[42px] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#07111E] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
                >
                  0.7x
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#0B172A] dark:text-white">
                {activeClip.questionEs}
              </p>
              <div className="space-y-2.5">
                {activeClip.options.map((opt) => {
                  const selected = selectedClipOption === opt;
                  const isCorrect =
                    clipStatus !== 'idle' && opt === activeClip.correctAnswer;
                  const isWrong = clipStatus === 'wrong' && selected;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={clipStatus === 'correct'}
                      onClick={() => {
                        setSelectedClipOption(opt);
                        setClipStatus('idle');
                      }}
                      className={`w-full min-h-[52px] text-left px-4 py-3 text-sm rounded-xl border transition-colors ${
                        isCorrect
                          ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-900 dark:text-teal-200 font-medium'
                          : isWrong
                          ? 'bg-red-50 dark:bg-red-950/60 border-red-400 text-red-900 dark:text-red-200'
                          : selected
                          ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-[#0B172A] dark:text-white'
                          : 'bg-white dark:bg-[#07111E] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowClipTranscript((v) => !v)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white underline underline-offset-2"
              >
                {showClipTranscript
                  ? 'Ocultar transcripción'
                  : 'Ver transcripción en inglés'}
              </button>

              <button
                type="button"
                disabled={!selectedClipOption || clipStatus === 'correct'}
                onClick={handleCheckClip}
                className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 rounded-xl"
              >
                Comprobar comprensión
              </button>
            </div>

            {showClipTranscript && (
              <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                “{activeClip.transcriptEn}”
              </div>
            )}

            {clipStatus !== 'idle' && (
              <div
                className={`flex items-center gap-2 text-xs font-medium rounded-xl px-4 py-3 border ${
                  clipStatus === 'correct'
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                    : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                }`}
              >
                {clipStatus === 'correct' ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      ¡Excelente oído técnico! Bloque de Listening diario actualizado (+10 XP).
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle
                      className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Escucha de nuevo en 0.7x e identifica la idea técnica principal.
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Mistake & Correction History */}
      {tab === 'mistakes' && (
        <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B172A] dark:text-white">
                Historial de Errores y Correcciones
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Cada error detectado por el Tutor IA o en lecciones queda guardado aquí para que lo practiques en voz alta.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['Todos', 'Charla IA', 'Lección', 'Pronunciación'].map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setMistakeFilter(src)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-xl border ${
                    mistakeFilter === src
                      ? 'bg-[#0B172A] dark:bg-sky-600 text-white border-[#0B172A] dark:border-sky-500'
                      : 'bg-white dark:bg-[#07111E] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          {filteredMistakes.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
              <History className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
              <p>
                Aún no tienes errores guardados aquí. Conforme practiques en Charla IA o Lecciones, tus correcciones aparecerán automáticamente.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMistakes.map((m) => (
                <div
                  key={m.id}
                  className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {m.source} · {m.dateIso}
                    </p>
                    <p className="text-xs text-red-700 dark:text-red-400 line-through">
                      Dijiste / elegiste: “{m.whatYouSaid}”
                    </p>
                    <p className="text-sm font-semibold text-teal-900 dark:text-teal-300">
                      Forma correcta: “{m.correctedEn}”
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {m.explanationEs}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakNaturalAiOrLocal(m.correctedEn, 'normal')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-700 dark:text-sky-300 bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Oír</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchMistakeDrill(m.correctedEn, m.explanationEs)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl"
                    >
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Practicar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
