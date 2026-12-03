import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Bookmark,
  Bot,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  GraduationCap,
  Keyboard,
  Lightbulb,
  Mic,
  RotateCcw,
  Send,
  Settings,
  Square,
  Target,
  Trophy,
  Turtle,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { CefrLevel, MistakeEntry } from '../types/learning';
import { postJsonSafe } from '../utils/api';
import {
  blobToBase64,
  getBestRecorderMimeType,
  LiveSpeechSession,
  speakNaturalAiOrLocal,
  startBrowserSpeechBackup,
  stopAllSpeech,
} from '../utils/audio';
import { AI_COACH_ROBOT_IMAGE } from './HvacMascot';

function RobotTutorAvatar({
  size = 'md',
  isSpeaking = false,
  isListening = false,
}: {
  size?: 'sm' | 'md';
  isSpeaking?: boolean;
  isListening?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const dimClass = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const ringClass = isSpeaking
    ? 'ring-2 ring-[#00D6C5] ring-offset-2 ring-offset-[#10254D]'
    : isListening
    ? 'ring-2 ring-[#FFC857] ring-offset-2 ring-offset-[#10254D]'
    : 'ring-2 ring-white/25';

  if (failed) {
    return (
      <div
        className={`${dimClass} rounded-full bg-[#168BFF] flex items-center justify-center text-white shrink-0 ${ringClass}`}
      >
        <Bot className={size === 'sm' ? 'w-5 h-5' : 'w-6 h-6'} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={AI_COACH_ROBOT_IMAGE}
      alt="AI English Tutor"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dimClass} rounded-full object-cover bg-[#101D32] shrink-0 transition-transform duration-200 ${
        isSpeaking ? 'scale-105' : 'scale-100'
      } ${ringClass}`}
    />
  );
}

interface CoachCorrection {
  hasMistake: boolean;
  errorSummaryEs: string;
  whyWrongEs: string;
  whyBullets?: string[];
  tipOfDayEs?: string;
  pronunciationTipEs?: string;
  correctedEn: string;
  professionalAltEn: string;
  phraseToRepeatEn: string;
}

interface RepeatCheckState {
  status: 'idle' | 'recording' | 'evaluating' | 'passed' | 'retry';
  transcript?: string;
  score?: number;
  feedbackEs?: string;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  textEn: string;
  textEs?: string;
  timestamp: string;
  showTranslation?: boolean;
  correction?: CoachCorrection;
  originalUserText?: string;
}

interface SavedTipEntry {
  id: string;
  correctedEn: string;
  whyBullets: string[];
  tipOfDayEs?: string;
}

type ScenarioCategory =
  | 'Todos'
  | 'Reuniones'
  | 'Supervisores'
  | 'Entrevistas'
  | 'Piso y 3D'
  | 'SAP y Kanban';

interface Scenario {
  id: string;
  category: Exclude<ScenarioCategory, 'Todos'>;
  titleEs: string;
  roleEs: string;
  descriptionEs: string;
  promptContext: string;
  openingEn: string;
  openingEs: string;
  initialSuggestions: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: 'production-meeting',
    category: 'Reuniones',
    titleEs: '1. Junta de Producción Diaria',
    roleEs: 'Gerente de Operaciones EE. UU.',
    descriptionEs:
      'Reporta eficiencia, scrap rate, paros no planeados y acciones del turno.',
    promptContext:
      'You are a US Operations Manager running the daily HVAC manufacturing production tier meeting. Ask the Process Engineer about line efficiency, unplanned downtime, scrap rate, and bottleneck containment.',
    openingEn:
      'Great! Let’s keep practicing. What did you work on at the HVAC line today?',
    openingEs:
      '¡Excelente! Sigamos practicando. ¿En qué trabajaste hoy en la línea HVAC?',
    initialSuggestions: [
      'Today I checked the condenser line and updated standard work.',
      'Efficiency dropped 5% due to a brazing fixture alignment issue.',
    ],
  },
  {
    id: 'engineering-3d',
    category: 'Piso y 3D',
    titleEs: '2. Reunión de Ingeniería y 3D CAD',
    roleEs: 'Ingeniero de Diseño EE. UU.',
    descriptionEs:
      'Revisa el modelo 3D y la BOM para extraer sub-ensambles antes de la línea principal.',
    promptContext:
      'You are a US HVAC Design Engineer meeting with the Process Engineer to review a 3D CAD assembly and Bill of Materials (BOM) for manufacturability (DFM) and offline sub-assemblies.',
    openingEn:
      'Hey! I shared the updated 3D assembly and BOM for the new rooftop unit. From a manufacturing standpoint, which components should we move offline?',
    openingEs:
      '¡Hola! Ya compartí el ensamble 3D actualizado y la BOM de la nueva unidad rooftop. Desde el punto de vista de manufactura, ¿qué componentes debemos mover fuera de línea?',
    initialSuggestions: [
      'Let’s pull the suction piping and electrical enclosure into an offline sub-assembly cell.',
      'Grouping those BOM items upstream will simplify main-line assembly.',
    ],
  },
  {
    id: 'results-presentation',
    category: 'Reuniones',
    titleEs: '3. Presentación de Resultados',
    roleEs: 'Director de Planta EE. UU.',
    descriptionEs:
      'Presenta métricas de mejora continua, ahorro de minutos y retorno operativo.',
    promptContext:
      'You are a US Plant Director listening to a Continuous Improvement results presentation by the Process Engineer. Ask concise follow-up questions about before-and-after cycle time, yield, and sustainability.',
    openingEn:
      'Thanks for putting this review together. Walk me through the before-and-after impact of your latest process improvement.',
    openingEs:
      'Gracias por preparar esta revisión. Explícame el impacto antes y después de tu última mejora de proceso.',
    initialSuggestions: [
      'Moving pipe sub-assemblies offline cut main-line cycle time by 22 percent.',
      'First-pass yield improved from 93% to 98.4% after updating standard work.',
    ],
  },
  {
    id: 'quality-capa',
    category: 'Reuniones',
    titleEs: '4. Problema de Calidad (5 Whys)',
    roleEs: 'Líder de Calidad EE. UU.',
    descriptionEs:
      'Explica causa raíz con 5 Whys / Fishbone y acciones correctivas y preventivas.',
    promptContext:
      'You are a US Quality Engineering Manager discussing a recurring brazing leak defect on evaporator coils. Ask for containment, 5 Whys root cause, and CAPA verification.',
    openingEn:
      'We saw three pinhole leaks on the evaporator header during pressure decay testing. What did your 5 Whys analysis find as the root cause?',
    openingEs:
      'Vimos tres microfugas en el cabezal del evaporador durante la prueba de caída de presión. ¿Qué encontró tu análisis de 5 Whys como causa raíz?',
    initialSuggestions: [
      'We traced the root cause to inconsistent nitrogen purge flow during brazing.',
      'As corrective action, we added a calibrated flow gauge and updated standard work.',
    ],
  },
  {
    id: 'cycle-time-smed',
    category: 'Piso y 3D',
    titleEs: '5. Discusión de Cycle Time y SMED',
    roleEs: 'Ingeniero Industrial Sr. EE. UU.',
    descriptionEs:
      'Analiza balanceo de línea, takt time y reducción de cambios de modelo con SMED.',
    promptContext:
      'You are a Senior Industrial Engineer in the US collaborating on a SMED changeover reduction and cycle time balancing project on an HVAC coil assembly line.',
    openingEn:
      'Changeovers on line four are still taking 42 minutes. Which internal setup steps can we convert to external tasks using SMED?',
    openingEs:
      'Los cambios de modelo en la línea cuatro siguen tomando 42 minutos. ¿Qué pasos internos de ajuste podemos convertir a tareas externas usando SMED?',
    initialSuggestions: [
      'We can stage the next model’s brazing fixtures offline before the line stops.',
      'Quick-release clamps will cut internal setup time in half.',
    ],
  },
  {
    id: 'npi-launch',
    category: 'Reuniones',
    titleEs: '6. Lanzamiento de Nuevo Producto (NPI)',
    roleEs: 'Gerente de Programa NPI',
    descriptionEs:
      'Valida Production Readiness, corridas piloto, ECNs y plan de acciones pendientes.',
    promptContext:
      'You are a US NPI Program Manager reviewing Production Readiness gates ahead of a commercial chiller pilot run. Ask about process validation, standard work, and open ECNs.',
    openingEn:
      'We are two weeks away from the pilot build. Are standard work instructions and process validation on track for launch?',
    openingEs:
      'Estamos a dos semanas de la corrida piloto. ¿Están en tiempo las instrucciones de trabajo estándar y la validación de proceso para el lanzamiento?',
    initialSuggestions: [
      'We are on track, with one pending ECN on the electrical control box bracket.',
      'Two feeder-cell fixtures are validated, and operator training finishes Thursday.',
    ],
  },
  {
    id: 'customer-visit',
    category: 'Supervisores',
    titleEs: '7. Visita de Cliente de EE. UU. a Planta',
    roleEs: 'Ingeniero de Calidad del Cliente',
    descriptionEs:
      'Recibe a un cliente estadounidense en el piso y demuestra control de proceso.',
    promptContext:
      'You are a visiting US Customer Quality Engineer walking the HVAC assembly floor. Ask polite but probing questions about leak testing, traceability, and electrical box inspection.',
    openingEn:
      'Thanks for hosting our audit team today. Can you walk me through how you prevent refrigerant leaks and verify electrical enclosures before final sign-off?',
    openingEs:
      'Gracias por recibir a nuestro equipo de auditoría hoy. ¿Nos puedes explicar cómo previenen fugas de refrigerante y verifican las cajas eléctricas antes de liberar?',
    initialSuggestions: [
      'Every coil undergoes nitrogen pressure decay testing plus helium leak checks.',
      'Electrical enclosures are pre-tested offline for torque and continuity before reaching the line.',
    ],
  },
  {
    id: 'us-manager',
    category: 'Supervisores',
    titleEs: '8. Junta 1:1 con Gerente de EE. UU.',
    roleEs: 'Director de Ingeniería EE. UU.',
    descriptionEs:
      'Negocia recursos, reporta riesgos técnicos y alinea prioridades estratégicas.',
    promptContext:
      'You are a US Engineering Director having a 1:1 sync with the Process Engineer. Discuss resource trade-offs, mitigation plans, and engineering priorities clearly.',
    openingEn:
      'Appreciate you hopping on this 1:1. What is your top bottleneck right now, and what support do you need from US engineering?',
    openingEs:
      'Gracias por conectarte a este 1:1. ¿Cuál es tu mayor cuello de botella ahorita y qué apoyo necesitas de ingeniería en EE. UU.?',
    initialSuggestions: [
      'I need design approval on ECN-412 so we can standardize the piping sub-assembly.',
      'Adding one torque station in the feeder cell has a small cost trade-off but boosts output 15%.',
    ],
  },
  {
    id: 'piping-electrical',
    category: 'Piso y 3D',
    titleEs: '9. Sub-ensambles: Tubería y Cajas Eléctricas',
    roleEs: 'Líder de Celda Auxiliar',
    descriptionEs:
      'Coordina kits de tubería de cobre, codos, riel DIN, clemas y gabinetes desde el 3D.',
    promptContext:
      'You are a Feeder Cell Lead working closely with the Process Engineer to pre-build copper pipe sub-assemblies and electrical control enclosures extracted from the 3D CAD BOM.',
    openingEn:
      'We pulled the parts from the 3D BOM for the new unit. Should we pre-wire the DIN rail and breakers inside the enclosure before delivering it to line two?',
    openingEs:
      'Sacamos las piezas de la BOM del 3D para la unidad nueva. ¿Pre-cableamos el riel DIN y las pastillas dentro del gabinete antes de entregarlo a la línea dos?',
    initialSuggestions: [
      'Yes, deliver the enclosure pre-wired with terminal blocks and cable glands installed.',
      'Also pre-braze the copper elbow sub-assembly so the main line only bolts it on.',
    ],
  },
  {
    id: 'job-interview',
    category: 'Entrevistas',
    titleEs: '10. Simulador de Entrevista en Inglés',
    roleEs: 'Reclutador Técnico / Gerente HVAC',
    descriptionEs:
      'Practica responder preguntas reales para puestos de Process / NPI Engineer bilingüe.',
    promptContext:
      'You are a US Hiring Manager interviewing the user for a Senior HVAC Manufacturing Process Engineer role. Ask realistic behavioral and technical questions (NPI, SMED, 3D DFM, root cause analysis).',
    openingEn:
      'Great to meet you! To start, tell me about a time you analyzed a 3D assembly or manufacturing bottleneck and measurably improved line efficiency.',
    openingEs:
      '¡Un gusto conocerte! Para empezar, cuéntame de alguna ocasión en la que analizaste un ensamble 3D o cuello de botella y mejoraste de forma medible la eficiencia de la línea.',
    initialSuggestions: [
      'In my plant, I reviewed 3D BOMs to move pipe and electrical sub-assemblies offline, cutting cycle time.',
      'I led a 5 Whys and SMED project that reduced changeover downtime by 35 percent.',
    ],
  },
  {
    id: 'sap-materials',
    category: 'SAP y Kanban',
    titleEs: '11. Auditoría de Materiales SAP (MD04 / MIGO)',
    roleEs: 'Planeador de Materiales EE. UU.',
    descriptionEs:
      'Verifica órdenes de producción (CO03), lista de materiales (CS03) y movimientos (MIGO / CO11N).',
    promptContext:
      'You are a US Materials & Production Control Lead reviewing an HVAC sub-assembly shortage in SAP (transactions MD04, CO03, CS03, MIGO, CO11N). Ask the Process Engineer to explain the BOM discrepancy or backflush variance.',
    openingEn:
      'Hi! MD04 shows a shortage of brazed copper elbows for tomorrow’s production order. Did you verify the BOM in CS03 and confirm yesterday’s MIGO movements?',
    openingEs:
      '¡Hola! MD04 muestra un faltante de codos de cobre para la orden de producción de mañana. ¿Verificaste la BOM en CS03 y confirmaste los movimientos en MIGO de ayer?',
    initialSuggestions: [
      'Yes, CS03 matches the latest ECN, and we are posting the goods issue in MIGO now.',
      'Backflush in CO11N under-consumed two elbows due to scrap; I logged QM01.',
    ],
  },
  {
    id: 'kanban-supermarket',
    category: 'SAP y Kanban',
    titleEs: '12. Supermercado y Sistema Kanban',
    roleEs: 'Líder Lean / Logística Interna EE. UU.',
    descriptionEs:
      'Optimiza contenedores two-bin, rutas de water spider y ciclos E-Kanban en SAP (PK13N).',
    promptContext:
      'You are a US Lean Manufacturing Specialist auditing a two-bin Kanban and E-Kanban supermarket system feeding an HVAC electrical box and piping line. Discuss pull signals, water spider routes, and safety stock.',
    openingEn:
      'We noticed two stockouts at the electrical enclosure station this morning. Should we adjust the E-Kanban container quantity in SAP or add a third bin?',
    openingEs:
      'Notamos dos faltantes en la estación de cajas eléctricas esta mañana. ¿Deberíamos ajustar la cantidad por contenedor E-Kanban en SAP o agregar una tercera caja?',
    initialSuggestions: [
      'Let’s add a third Kanban bin and recalculate the control cycle for our new takt time.',
      'The water spider route needs a 15-minute replenishment cadence from the supermarket.',
    ],
  },
];

const SCENARIO_CATEGORIES: ScenarioCategory[] = [
  'Todos',
  'Reuniones',
  'Supervisores',
  'Entrevistas',
  'Piso y 3D',
  'SAP y Kanban',
];

const CEFR_ORDER: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function nextCefrLevel(level: CefrLevel): CefrLevel {
  const idx = CEFR_ORDER.indexOf(level);
  if (idx < 0 || idx >= CEFR_ORDER.length - 1) return 'C2';
  return CEFR_ORDER[idx + 1];
}

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '09:41 AM';
  }
}

function normalizeToken(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9']/g, '');
}

interface DiffWord {
  word: string;
  changed: boolean;
}

function computeCorrectedWordDiff(userText: string, correctedText: string): DiffWord[] {
  const userTokens = new Set(
    userText
      .split(/\s+/)
      .map(normalizeToken)
      .filter(Boolean)
  );

  const correctedWords = correctedText.trim().split(/\s+/).filter(Boolean);
  return correctedWords.map((raw) => {
    const clean = normalizeToken(raw);
    const isCapitalFix =
      raw === 'I' && userText.split(/\s+/).some((u) => u === 'i');
    const changed = Boolean(clean) && (!userTokens.has(clean) || isCapitalFix);
    return { word: raw, changed };
  });
}

interface AiSpeakingCoachViewProps {
  cefrLevel: CefrLevel;
  onEarnXp: (amount: number, minutes?: number) => void;
  onRecordMistake: (entry: Omit<MistakeEntry, 'id' | 'dateIso'>) => void;
  onCompleteConversationBlock: () => void;
  onBack?: () => void;
}

export function AiSpeakingCoachView({
  cefrLevel,
  onEarnXp,
  onRecordMistake,
  onCompleteConversationBlock,
  onBack,
}: AiSpeakingCoachViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<ScenarioCategory>('Todos');
  const [selectedScenario, setSelectedScenario] = useState<Scenario>(SCENARIOS[0]);
  const [activeCefr, setActiveCefr] = useState<CefrLevel>(cefrLevel);
  const [speechRate, setSpeechRate] = useState<'normal' | 'slow'>(
    cefrLevel === 'A1' || cefrLevel === 'A2' ? 'slow' : 'normal'
  );
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [turnsCompleted, setTurnsCompleted] = useState(0);

  // Header drawers (Settings, Bookmarks/Saved Tips, Summary/Progress)
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'settings' | 'bookmarks' | 'summary'
  >('none');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savedTips, setSavedTips] = useState<SavedTipEntry[]>([]);

  const visibleScenarios = useMemo(
    () =>
      selectedCategory === 'Todos'
        ? SCENARIOS
        : SCENARIOS.filter((s) => s.category === selectedCategory),
    [selectedCategory]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'init-0',
      role: 'assistant',
      textEn: SCENARIOS[0].openingEn,
      textEs: SCENARIOS[0].openingEs,
      timestamp: formatNowTime(),
      showTranslation: false,
    },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(
    SCENARIOS[0].initialSuggestions
  );
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isCoachSpeaking, setIsCoachSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryPayload, setRetryPayload] = useState<{
    text: string;
    inputMode: 'voice' | 'text';
    userMsgId: string;
  } | null>(null);

  const [repeatStates, setRepeatStates] = useState<Record<string, RepeatCheckState>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const liveSpeechRef = useRef<LiveSpeechSession | null>(null);

  // Synchronous double-tap / concurrency locks
  const micInitLockRef = useRef(false);
  const sendLockRef = useRef(false);
  const repeatLockRef = useRef(false);
  const scenarioEpochRef = useRef(0);

  const speakCoach = (text: string, rate: 'normal' | 'slow' = speechRate) => {
    speakNaturalAiOrLocal(text, rate, {
      onStart: () => setIsCoachSpeaking(true),
      onEnd: () => setIsCoachSpeaking(false),
    });
  };

  useEffect(() => {
    setActiveCefr(cefrLevel);
  }, [cefrLevel]);

  const scrollToBottom = (smooth = true) => {
    chatBottomRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'end',
    });
  };

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, isThinking, isTranscribing, errorMsg]);

  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const handleViewportResize = () => {
      if (document.activeElement === inputRef.current) {
        window.setTimeout(() => scrollToBottom(true), 80);
      }
    };
    vv.addEventListener('resize', handleViewportResize);
    return () => vv.removeEventListener('resize', handleViewportResize);
  }, []);

  const cleanupActiveRecording = () => {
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
    micInitLockRef.current = false;
    setIsRecording(false);
    setRecordSeconds(0);
  };

  useEffect(() => {
    return () => {
      stopAllSpeech();
      cleanupActiveRecording();
    };
  }, []);

  const resetScenario = (scenario: Scenario) => {
    scenarioEpochRef.current += 1;
    sendLockRef.current = false;
    repeatLockRef.current = false;
    stopAllSpeech();
    cleanupActiveRecording();

    setSelectedScenario(scenario);
    setMessages([
      {
        id: `init-${scenario.id}-${Date.now()}`,
        role: 'assistant',
        textEn: scenario.openingEn,
        textEs: scenario.openingEs,
        timestamp: formatNowTime(),
        showTranslation: false,
      },
    ]);
    setSuggestions(scenario.initialSuggestions);
    setErrorMsg(null);
    setRetryPayload(null);
    setInputText('');
    setIsTranscribing(false);
    setIsThinking(false);
    setRepeatStates({});
    setActiveDrawer('none');
    if (autoSpeak) {
      speakCoach(scenario.openingEn, speechRate);
    }
  };

  const toggleTranslation = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, showTranslation: !m.showTranslation } : m
      )
    );
  };

  const toggleSaveTip = (msgId: string, correction: CoachCorrection) => {
    setSavedTips((prev) => {
      const exists = prev.some((item) => item.id === msgId);
      if (exists) {
        return prev.filter((item) => item.id !== msgId);
      }
      return [
        {
          id: msgId,
          correctedEn: correction.correctedEn,
          whyBullets: correction.whyBullets ?? [correction.whyWrongEs],
          tipOfDayEs: correction.tipOfDayEs,
        },
        ...prev,
      ];
    });
  };

  const sendMessageToCoach = async (
    textToSend: string,
    inputMode: 'voice' | 'text' = 'text',
    epochSnapshot = scenarioEpochRef.current,
    existingUserMsgId?: string
  ) => {
    const cleanText = textToSend.trim();
    if (!cleanText || sendLockRef.current || isThinking) return;
    sendLockRef.current = true;

    setErrorMsg(null);
    setRetryPayload(null);
    const userMsgId = existingUserMsgId ?? `user-${Date.now()}`;
    const msgTime = formatNowTime();
    const historySnapshot = messages
      .filter((m) => m.id !== existingUserMsgId)
      .map((m) => ({
        role: m.role,
        text: m.textEn,
      }));

    if (!existingUserMsgId) {
      setMessages((prev) => [
        ...prev,
        {
          id: userMsgId,
          role: 'user',
          textEn: cleanText,
          timestamp: msgTime,
        },
      ]);
      setInputText('');
    }
    setIsThinking(true);

    try {
      const requestBody = {
        scenarioTitle: selectedScenario.titleEs,
        scenarioPrompt: selectedScenario.promptContext,
        cefrLevel: activeCefr,
        inputMode,
        history: historySnapshot,
        userMessage: cleanText,
      };

      const callChatOnce = () =>
        postJsonSafe<{
          replyEn: string;
          replyEs: string;
          correction?: CoachCorrection;
          suggestedReplies?: string[];
        }>(
          '/api/coach/chat',
          requestBody,
          'No se pudo obtener respuesta del tutor IA.',
          26000
        );

      let response = await callChatOnce();

      // Silent automatic retry once for transient 503/504/429 spikes
      if (
        !response.ok &&
        (response.status === 503 || response.status === 504 || response.status === 429) &&
        epochSnapshot === scenarioEpochRef.current
      ) {
        await new Promise((r) => window.setTimeout(r, 950));
        if (epochSnapshot !== scenarioEpochRef.current) return;
        response = await callChatOnce();
      }

      if (epochSnapshot !== scenarioEpochRef.current) return;

      const { ok, data } = response;
      if (!ok) {
        throw new Error(data.error || 'No se pudo obtener respuesta del tutor IA.');
      }

      const correction: CoachCorrection | undefined = data.correction;
      if (correction?.hasMistake) {
        onRecordMistake({
          source: 'Charla IA',
          whatYouSaid: cleanText,
          correctedEn: correction.correctedEn,
          explanationEs: correction.whyWrongEs,
        });
      }

      const aiMsgId = `ai-${Date.now()}`;
      const replyTime = formatNowTime();
      setMessages((prev) =>
        prev
          .map((m) =>
            m.id === userMsgId
              ? { ...m, correction, originalUserText: cleanText }
              : m
          )
          .concat({
            id: aiMsgId,
            role: 'assistant',
            textEn: data.replyEn,
            textEs: data.replyEs,
            timestamp: replyTime,
            showTranslation: false,
          })
      );

      if (Array.isArray(data.suggestedReplies) && data.suggestedReplies.length > 0) {
        setSuggestions(data.suggestedReplies.slice(0, 2));
      }

      const nextTurns = turnsCompleted + 1;
      setTurnsCompleted(nextTurns);
      onEarnXp(8, 2);
      if (nextTurns >= 2) {
        onCompleteConversationBlock();
      }

      if (autoSpeak && data.replyEn) {
        speakCoach(data.replyEn, speechRate);
      }
    } catch (err) {
      if (epochSnapshot === scenarioEpochRef.current) {
        setRetryPayload({ text: cleanText, inputMode, userMsgId });
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Error al conectar con el tutor IA.'
        );
      }
    } finally {
      sendLockRef.current = false;
      if (epochSnapshot === scenarioEpochRef.current) {
        setIsThinking(false);
      }
    }
  };

  const startRecording = async (repeatTarget?: { msgId: string; phraseEn: string }) => {
    if (
      micInitLockRef.current ||
      sendLockRef.current ||
      repeatLockRef.current ||
      isRecording ||
      isTranscribing ||
      isThinking
    ) {
      return;
    }

    micInitLockRef.current = true;
    const epochSnapshot = scenarioEpochRef.current;
    setErrorMsg(null);
    stopAllSpeech();

    if (!navigator?.mediaDevices?.getUserMedia) {
      micInitLockRef.current = false;
      setErrorMsg(
        'Tu navegador no permite grabar audio aquí. Puedes escribir tu respuesta abajo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (epochSnapshot !== scenarioEpochRef.current) {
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

        if (epochSnapshot !== scenarioEpochRef.current) return;

        const fallbackMime = mimeType || 'audio/mp4';
        const blobMime = recorder.mimeType || fallbackMime;
        const blob = new Blob(chunksRef.current, {
          type: blobMime,
        });

        if (blob.size < 100 && !browserBackupText) {
          if (repeatTarget) {
            setRepeatStates((p) => ({
              ...p,
              [repeatTarget.msgId]: {
                status: 'retry',
                feedbackEs: 'No detectamos audio claro.',
              },
            }));
          } else {
            setErrorMsg(
              'No detectamos voz. Revisa que tu micrófono no esté silenciado.'
            );
          }
          return;
        }

        if (repeatTarget) {
          repeatLockRef.current = true;
          setRepeatStates((p) => ({
            ...p,
            [repeatTarget.msgId]: { status: 'evaluating' },
          }));
        } else {
          setIsTranscribing(true);
        }

        try {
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
                  mimeType: blob.type || blobMime,
                },
                'No se pudo transcribir tu voz.',
                25000
              );
              if (epochSnapshot !== scenarioEpochRef.current) return;
              if (trOk && typeof trData.transcript === 'string') {
                serverTranscript = trData.transcript.trim();
              } else if (!browserBackupText) {
                throw new Error(trData.error || 'No se pudo transcribir tu voz.');
              }
            } catch (trErr) {
              if (!browserBackupText) {
                throw trErr;
              }
            }
          }

          if (epochSnapshot !== scenarioEpochRef.current) return;

          const transcript = serverTranscript || browserBackupText;
          if (!transcript) {
            throw new Error(
              'No se escuchó con claridad. Habla un poco más fuerte e intenta de nuevo.'
            );
          }

          if (repeatTarget) {
            const { ok: evOk, data: evData } = await postJsonSafe<{
              status?: string;
              overallScore?: number;
              feedbackEs?: string;
            }>(
              '/api/speaking/evaluate',
              {
                targetEn: repeatTarget.phraseEn,
                spokenText: transcript,
                contextEs: 'Repetición de frase corregida durante charla IA.',
              },
              'Error evaluando repetición.',
              25000
            );
            if (epochSnapshot !== scenarioEpochRef.current) return;
            if (!evOk) {
              throw new Error(evData.error || 'Error evaluando repetición.');
            }
            const score = evData.overallScore ?? 78;
            setRepeatStates((p) => ({
              ...p,
              [repeatTarget.msgId]: {
                status: evData.status === 'retry' ? 'retry' : 'passed',
                transcript,
                score,
                feedbackEs: evData.feedbackEs,
              },
            }));
            if (evData.status !== 'retry') {
              onEarnXp(4, 1);
            }
          } else {
            await sendMessageToCoach(transcript, 'voice', epochSnapshot);
          }
        } catch (err) {
          if (epochSnapshot === scenarioEpochRef.current) {
            const msg = err instanceof Error ? err.message : 'Error al procesar tu audio.';
            if (repeatTarget) {
              setRepeatStates((p) => ({
                ...p,
                [repeatTarget.msgId]: { status: 'retry', feedbackEs: msg },
              }));
            } else {
              setErrorMsg(msg);
            }
          }
        } finally {
          repeatLockRef.current = false;
          if (epochSnapshot === scenarioEpochRef.current) {
            setIsTranscribing(false);
          }
        }
      };

      liveSpeechRef.current = startBrowserSpeechBackup();
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      if (repeatTarget) {
        setRepeatStates((p) => ({
          ...p,
          [repeatTarget.msgId]: { status: 'recording' },
        }));
      }
      setRecordSeconds(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 29) {
            stopRecording();
            return 30;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg(
        'No tenemos permiso para usar el micrófono. Actívalo en tu navegador o escribe tu respuesta.'
      );
    } finally {
      micInitLockRef.current = false;
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const progressPct = Math.min(100, Math.max(20, 25 + turnsCompleted * 15));
  const targetCefr = nextCefrLevel(activeCefr);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT SIDEBAR (Desktop): HVAC Scenario Selector */}
      <aside className="hidden lg:block lg:col-span-4 space-y-4 min-w-0">
        <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-4 space-y-3 shadow-xs">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#168BFF] dark:text-[#00D6C5]">
              Escenarios Reales HVAC
            </p>
            <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
              Elige tu situación laboral
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SCENARIO_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    if (cat !== 'Todos') {
                      const firstMatch = SCENARIOS.find((s) => s.category === cat);
                      if (firstMatch && selectedScenario.category !== cat) {
                        resetScenario(firstMatch);
                      }
                    }
                  }}
                  className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#168BFF] text-white border-[#168BFF]'
                      : 'bg-slate-50 dark:bg-[#101D32] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#244D68]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pt-1 pr-1">
            {visibleScenarios.map((sc) => {
              const active = selectedScenario.id === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => resetScenario(sc)}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-[#1E3B63] border-[#168BFF] dark:border-[#00D6C5] text-[#101D32] dark:text-white'
                      : 'bg-white dark:bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-[#101D32]/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-sm font-bold text-[#101D32] dark:text-white block">
                    {sc.titleEs}
                  </span>
                  <p className="text-xs text-[#168BFF] dark:text-[#00D6C5] font-semibold mt-0.5">
                    {sc.roleEs} · {sc.category}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                    {sc.descriptionEs}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN STAGE: Clean WhatsApp-Style Full-Screen Chat */}
      <section className="lg:col-span-8 min-w-0 bg-[#EBF2FC] dark:bg-[#0D192C] border-0 md:border border-slate-200 dark:border-[#244D68] rounded-none md:rounded-3xl overflow-hidden flex flex-col h-[calc(100dvh-4rem)] md:h-[calc(100dvh-7.5rem)] md:min-h-[580px] md:max-h-[840px] shadow-none md:shadow-xl">
        {/* 1. Compact WhatsApp-Style Deep Navy Header */}
        <header className="bg-gradient-to-r from-[#0F234A] via-[#132E61] to-[#173A7A] dark:from-[#0C1933] dark:via-[#12264A] dark:to-[#163160] text-white px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Volver al inicio"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-white/90 hover:bg-white/10 transition-colors shrink-0"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            )}

            <RobotTutorAvatar
              size="sm"
              isSpeaking={isCoachSpeaking}
              isListening={isRecording}
            />

            <button
              type="button"
              onClick={() =>
                setActiveDrawer((d) => (d === 'settings' ? 'none' : 'settings'))
              }
              className="min-w-0 text-left"
              aria-label="Cambiar escenario o nivel"
            >
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-white truncate">
                AI English Tutor
              </h1>
              <p className="text-[11px] sm:text-xs text-sky-100/90 flex items-center gap-1.5 truncate">
                <span
                  className="inline-block w-2 h-2 rounded-full bg-[#00D6C5] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {isCoachSpeaking
                    ? 'Hablando contigo...'
                    : isRecording
                    ? `Escuchando (${recordSeconds}s)...`
                    : isTranscribing || isThinking
                    ? 'Escribiendo respuesta...'
                    : `${selectedScenario.titleEs} · ${activeCefr}`}
                </span>
              </p>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCoachSpeaking && (
              <button
                type="button"
                onClick={stopAllSpeech}
                aria-label="Detener voz"
                className="min-h-[36px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-bold text-white bg-rose-500/90 hover:bg-rose-600 rounded-xl"
              >
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span className="hidden sm:inline">Silenciar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setActiveDrawer((d) => (d === 'summary' ? 'none' : 'summary'))
              }
              aria-label="Ver progreso de sesión"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border transition-colors ${
                activeDrawer === 'summary'
                  ? 'bg-[#FFC857] text-[#101D32] border-[#FFC857]'
                  : 'bg-white/10 hover:bg-white/20 text-[#FFC857] border-white/15'
              }`}
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer((d) => (d === 'bookmarks' ? 'none' : 'bookmarks'))
              }
              aria-label="Tips guardados"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border transition-colors relative ${
                activeDrawer === 'bookmarks'
                  ? 'bg-[#00D6C5] text-[#101D32] border-[#00D6C5]'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              {savedTips.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FFC857] text-[#101D32] font-mono text-[10px] font-bold flex items-center justify-center">
                  {savedTips.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer((d) => (d === 'settings' ? 'none' : 'settings'))
              }
              aria-label="Escenarios y ajustes"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border transition-colors ${
                activeDrawer === 'settings'
                  ? 'bg-[#00D6C5] text-[#101D32] border-[#00D6C5]'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Collapsible Header Drawers (Settings + Mobile Scenario Switcher / Bookmarks / Summary) */}
        {activeDrawer === 'settings' && (
          <div className="mx-3 sm:mx-5 mt-2.5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5 space-y-3 shadow-sm shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#101D32] dark:text-white">
                Escenario y Ajustes
              </span>
              <button
                type="button"
                onClick={() => resetScenario(selectedScenario)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#168BFF] dark:text-[#00D6C5]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reiniciar chat</span>
              </button>
            </div>

            <div className="lg:hidden">
              <select
                aria-label="Seleccionar escenario de conversación"
                value={selectedScenario.id}
                onChange={(e) => {
                  const found = SCENARIOS.find((s) => s.id === e.target.value);
                  if (found) resetScenario(found);
                }}
                className="w-full min-h-[40px] px-3 py-1.5 text-sm font-semibold bg-slate-50 dark:bg-[#101D32] text-[#101D32] dark:text-white border border-slate-200 dark:border-[#244D68] rounded-xl"
              >
                {SCENARIOS.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.titleEs} — {sc.roleEs}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl px-3 py-2 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Nivel MCER
                </span>
                <select
                  value={activeCefr}
                  onChange={(e) => setActiveCefr(e.target.value as CefrLevel)}
                  className="font-mono font-bold bg-transparent text-[#101D32] dark:text-white focus:outline-none"
                >
                  {CEFR_ORDER.map((lvl) => (
                    <option key={lvl} value={lvl} className="text-[#101D32]">
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Velocidad
                </span>
                <div className="flex items-center gap-1">
                  {(['slow', 'normal'] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSpeechRate(spd)}
                      className={`px-2 py-1 rounded-lg font-bold transition-colors ${
                        speechRate === spd
                          ? 'bg-[#168BFF] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {spd === 'slow' ? '0.7x' : 'Normal'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAutoSpeak((v) => !v)}
                className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl px-3 py-2 text-xs font-semibold text-[#101D32] dark:text-white"
              >
                <span>Voz automática</span>
                <span className="inline-flex items-center gap-1 text-[#168BFF] dark:text-[#00D6C5]">
                  {autoSpeak ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sí</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span>No</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </div>
        )}

        {activeDrawer === 'bookmarks' && (
          <div className="mx-3 sm:mx-5 mt-2.5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-4 space-y-2.5 max-h-48 overflow-y-auto shadow-sm shrink-0">
            <p className="text-xs font-bold text-[#101D32] dark:text-white">
              Frases y Correcciones Guardadas ({savedTips.length})
            </p>
            {savedTips.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-300">
                Toca el icono de marcador en cualquier tarjeta de corrección para guardarla aquí.
              </p>
            ) : (
              <div className="space-y-2">
                {savedTips.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#101D32] dark:text-white truncate">
                        {item.correctedEn}
                      </p>
                      {item.whyBullets[0] && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                          {item.whyBullets[0]}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakCoach(item.correctedEn, 'normal')}
                      aria-label="Escuchar frase guardada"
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#168BFF] dark:text-[#00D6C5]"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeDrawer === 'summary' && (
          <div className="mx-3 sm:mx-5 mt-2.5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl p-3.5 space-y-2.5 text-xs shadow-sm shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#168BFF] dark:text-[#00D6C5]" aria-hidden="true" />
                <span className="font-bold text-[#101D32] dark:text-white">
                  Progreso · {activeCefr} → {targetCefr}
                </span>
              </div>
              <span className="font-mono font-bold text-[#168BFF] dark:text-[#00D6C5] tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-[#101D32] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-slate-600 dark:text-slate-200 tabular-nums">
              <span>Turnos: {turnsCompleted}</span>
              <span>
                Correcciones:{' '}
                {messages.filter((m) => m.role === 'user' && m.correction?.hasMistake).length}
              </span>
              <span>
                Repetidas:{' '}
                {Object.values(repeatStates).filter((r) => r.status === 'passed').length}
              </span>
            </div>
          </div>
        )}

        {/* 3. Conversation Stream */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
          {messages.map((msg) => {
            if (msg.role === 'assistant') {
              return (
                <div key={msg.id} className="flex items-start gap-2.5 max-w-xl">
                  <div className="pt-1 shrink-0">
                    <RobotTutorAvatar size="sm" />
                  </div>
                  <div className="flex-1 min-w-0 bg-white dark:bg-[#172B47] border border-slate-200/80 dark:border-[#244D68] rounded-2xl rounded-tl-md p-3.5 sm:p-4 space-y-2.5 shadow-xs">
                    <p className="text-[15px] sm:text-base font-medium text-[#101D32] dark:text-white leading-relaxed">
                      {msg.textEn}
                    </p>

                    {msg.showTranslation && msg.textEs && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-[#244D68]">
                        {msg.textEs}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakCoach(msg.textEn, 'normal')}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5] bg-sky-50 dark:bg-[#101D32] rounded-lg"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Escuchar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakCoach(msg.textEn, 'slow')}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] rounded-lg"
                        >
                          <Turtle className="w-3.5 h-3.5 text-[#00D6C5]" aria-hidden="true" />
                          <span>0.7x</span>
                        </button>
                        {msg.textEs && (
                          <button
                            type="button"
                            onClick={() => toggleTranslation(msg.id)}
                            className="min-h-[32px] px-2 text-xs font-semibold text-slate-500 dark:text-slate-300 underline underline-offset-2"
                          >
                            {msg.showTranslation ? 'Ocultar ES' : 'Ver ES'}
                          </button>
                        )}
                      </div>

                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            const rep = repeatStates[msg.id];
            const isSaved = savedTips.some((s) => s.id === msg.id);
            const diffWords = msg.correction
              ? computeCorrectedWordDiff(
                  msg.originalUserText || msg.textEn,
                  msg.correction.correctedEn
                )
              : [];
            const whyBullets =
              msg.correction?.whyBullets && msg.correction.whyBullets.length > 0
                ? msg.correction.whyBullets
                : msg.correction?.whyWrongEs
                ? [msg.correction.whyWrongEs]
                : [];

            return (
              <div key={msg.id} className="space-y-4">
                {/* User Blue Bubble matching Reference */}
                <div className="flex justify-end">
                  <div className="max-w-lg bg-[#168BFF] text-white rounded-2xl rounded-tr-md px-4 py-3 shadow-sm space-y-1">
                    <p className="text-[15px] sm:text-base leading-relaxed">
                      {msg.textEn}
                    </p>
                    <div className="flex items-center justify-end gap-1.5 text-[11px] text-sky-100/90 font-mono tabular-nums">
                      <span>{msg.timestamp}</span>
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                {/* AI Correction Card matching Reference ("Correction" + green words + "Why?" bullets) */}
                {msg.correction && (
                  <div className="flex items-start gap-2.5 max-w-xl">
                    <div className="pt-1 shrink-0">
                      <RobotTutorAvatar size="sm" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-3">
                      <div className="bg-white dark:bg-[#172B47] border border-slate-200/80 dark:border-[#244D68] rounded-2xl rounded-tl-md p-4 space-y-3.5 shadow-xs">
                        {/* Header row: Correction pill + Audio + Bookmark */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {msg.correction.hasMistake ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-bold">
                                <XCircle className="w-4 h-4 text-rose-500" aria-hidden="true" />
                                <span>Correction</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-[#0E3537] text-emerald-700 dark:text-[#00D6C5] text-xs font-bold">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Great Clarity!</span>
                              </span>
                            )}
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-300 truncate">
                              {msg.correction.errorSummaryEs}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                speakCoach(msg.correction!.correctedEn, 'normal')
                              }
                              aria-label="Escuchar versión correcta"
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#168BFF] dark:text-[#00D6C5] hover:bg-sky-50 dark:hover:bg-[#101D32]"
                            >
                              <Volume2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSaveTip(msg.id, msg.correction!)}
                              aria-label="Guardar corrección"
                              className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg transition-colors ${
                                isSaved
                                  ? 'text-[#FFC857] bg-amber-50 dark:bg-[#101D32]'
                                  : 'text-slate-400 hover:text-[#168BFF] dark:hover:text-[#00D6C5]'
                              }`}
                            >
                              <Bookmark
                                className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </div>

                        {/* Word-Level Highlighted Corrected Sentence */}
                        <p className="text-[15px] sm:text-base leading-relaxed text-[#101D32] dark:text-white font-medium">
                          {diffWords.map((dw, i) => (
                            <span key={`${dw.word}-${i}`}>
                              <span
                                className={
                                  dw.changed && msg.correction?.hasMistake
                                    ? 'text-emerald-600 dark:text-[#00D6C5] font-bold'
                                    : undefined
                                }
                              >
                                {dw.word}
                              </span>
                              {i < diffWords.length - 1 ? ' ' : ''}
                            </span>
                          ))}
                        </p>

                        {/* Why? Section matching Reference */}
                        <div className="pt-3 border-t border-slate-100 dark:border-[#244D68] space-y-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-[#0E3537] text-emerald-700 dark:text-[#00D6C5] text-xs font-bold">
                            <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Why?</span>
                          </span>

                          <ul className="space-y-1.5 text-xs sm:text-sm text-[#101D32] dark:text-slate-100">
                            {whyBullets.map((bullet, bIdx) => (
                              <li key={bIdx} className="flex items-start gap-2">
                                <span
                                  className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#168BFF] dark:bg-[#00D6C5] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="leading-snug">{bullet}</span>
                              </li>
                            ))}
                          </ul>

                          {msg.correction.whyBullets &&
                            msg.correction.whyBullets.length > 0 &&
                            msg.correction.whyWrongEs && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                                {msg.correction.whyWrongEs}
                              </p>
                            )}
                        </div>

                        {/* Executive Alternative + Pronunciation Tip */}
                        <div className="bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl p-3 space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-bold text-[#168BFF] dark:text-[#00D6C5]">
                                Nivel Ejecutivo:{' '}
                              </span>
                              <span className="font-semibold text-[#101D32] dark:text-white">
                                “{msg.correction.professionalAltEn}”
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                speakCoach(msg.correction!.professionalAltEn, 'normal')
                              }
                              aria-label="Oír nivel ejecutivo"
                              className="text-[#168BFF] dark:text-[#00D6C5] shrink-0 p-1"
                            >
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          {msg.correction.pronunciationTipEs && (
                            <p className="text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200 dark:border-[#244D68]">
                              <strong className="text-[#101D32] dark:text-white">
                                Pronunciación:{' '}
                              </strong>
                              {msg.correction.pronunciationTipEs}
                            </p>
                          )}
                        </div>

                        {/* Repeat Phrase Oral Check (+4 XP) */}
                        {msg.correction.phraseToRepeatEn && (
                          <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              <span className="font-semibold">Practica decir: </span>
                              <span className="font-mono font-semibold text-[#101D32] dark:text-white">
                                “{msg.correction.phraseToRepeatEn}”
                              </span>
                            </div>

                            {rep?.status === 'recording' ? (
                              <button
                                type="button"
                                onClick={stopRecording}
                                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 rounded-xl"
                              >
                                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                                <span>Detener ({recordSeconds}s)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  isRecording ||
                                  isTranscribing ||
                                  isThinking ||
                                  rep?.status === 'evaluating'
                                }
                                onClick={() =>
                                  startRecording({
                                    msgId: msg.id,
                                    phraseEn: msg.correction!.phraseToRepeatEn,
                                  })
                                }
                                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors ${
                                  rep?.status === 'passed'
                                    ? 'bg-[#00D6C5] text-[#101D32] border-[#00D6C5]'
                                    : 'bg-slate-50 dark:bg-[#101D32] text-[#101D32] dark:text-white border-slate-200 dark:border-[#244D68] hover:border-[#168BFF]'
                                }`}
                              >
                                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {rep?.status === 'evaluating'
                                    ? 'Evaluando...'
                                    : rep?.status === 'passed'
                                    ? `Repetida (${rep.score}/100)`
                                    : 'Repetir frase (+4 XP)'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}

                        {rep?.feedbackEs && (
                          <p
                            className={`text-xs font-semibold ${
                              rep.status === 'passed'
                                ? 'text-emerald-700 dark:text-[#00D6C5]'
                                : 'text-amber-700 dark:text-[#FFC857]'
                            }`}
                          >
                            {rep.transcript ? `Escuchamos "${rep.transcript}". ` : ''}
                            {rep.feedbackEs}
                          </p>
                        )}

                        <div className="flex justify-end">
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {msg.timestamp}
                          </span>
                        </div>
                      </div>

                      {/* "Tip del día" Card matching Reference Callout */}
                      {msg.correction.tipOfDayEs && (
                        <div className="bg-gradient-to-r from-[#DCE8FF] to-[#E9F1FF] dark:from-[#173057] dark:to-[#132544] border border-blue-200/80 dark:border-[#2B5A82] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
                          <div className="w-11 h-11 rounded-2xl bg-white/75 dark:bg-[#101D32] flex items-center justify-center shrink-0">
                            <GraduationCap
                              className="w-6 h-6 text-[#183B7A] dark:text-[#00D6C5]"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="pl-3 border-l border-blue-300/70 dark:border-[#2B5A82] space-y-0.5 min-w-0">
                            <p className="font-display text-sm font-bold text-[#168BFF] dark:text-[#00D6C5]">
                              Tip del día
                            </p>
                            <p className="text-xs sm:text-sm text-[#101D32] dark:text-slate-100 leading-snug">
                              {msg.correction.tipOfDayEs}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {(isTranscribing || isThinking) && (
            <div className="flex items-start gap-2.5 max-w-xs">
              <RobotTutorAvatar size="sm" />
              <div className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-2xl px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-200 shadow-xs">
                {isTranscribing
                  ? 'Transcribiendo tu voz...'
                  : 'Analizando tu inglés y preparando respuesta...'}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={isThinking}
                onClick={() => {
                  if (retryPayload) {
                    sendMessageToCoach(
                      retryPayload.text,
                      retryPayload.inputMode,
                      scenarioEpochRef.current,
                      retryPayload.userMsgId
                    );
                  } else {
                    setErrorMsg(null);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs hover:border-[#168BFF] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#168BFF] dark:text-[#00D6C5] shrink-0" aria-hidden="true" />
                <span>
                  {retryPayload
                    ? 'La conexión estuvo ocupada. Toca aquí para enviar de nuevo.'
                    : errorMsg}
                </span>
              </button>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* 4. WhatsApp-Style Floating Pill Composer Dock */}
        <div className="px-3 sm:px-5 pb-3 pt-2 space-y-2 bg-[#EBF2FC]/95 dark:bg-[#0D192C]/95 border-t border-slate-200/70 dark:border-[#244D68]/70 shrink-0">
          {showSuggestions && suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((sug) => (
                <div
                  key={sug}
                  className="inline-flex items-stretch bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-xl overflow-hidden max-w-full shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => speakCoach(sug, 'slow')}
                    aria-label={`Escuchar sugerencia: ${sug}`}
                    className="px-2.5 py-1.5 text-[#168BFF] dark:text-[#00D6C5] border-r border-slate-200 dark:border-[#244D68] shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputText(sug);
                      inputRef.current?.focus();
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1D3557] text-left"
                  >
                    {sug}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            {/* Rounded Pill Input Dock */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessageToCoach(inputText, 'text');
              }}
              className="flex-1 min-w-0 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-full p-1.5 flex items-center gap-1.5 shadow-sm"
            >
              <button
                type="button"
                onClick={() => {
                  setShowSuggestions((v) => !v);
                }}
                aria-label="Mostrar u ocultar frases sugeridas"
                className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  showSuggestions
                    ? 'text-[#168BFF] dark:text-[#00D6C5] bg-sky-50 dark:bg-[#101D32]'
                    : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#101D32]'
                }`}
              >
                <Keyboard className="w-5 h-5" aria-hidden="true" />
              </button>

              <input
                ref={inputRef}
                type="text"
                autoComplete="off"
                enterKeyHint="send"
                value={inputText}
                disabled={isRecording || isTranscribing || isThinking}
                onFocus={() => {
                  window.setTimeout(() => scrollToBottom(true), 160);
                  window.setTimeout(() => scrollToBottom(true), 360);
                }}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isRecording
                    ? `Escuchando tu voz (${recordSeconds}s)...`
                    : 'Escribe en inglés...'
                }
                className="flex-1 min-w-0 bg-transparent px-2 py-2 text-base text-[#101D32] dark:text-white placeholder:text-slate-400 focus:outline-none"
              />

              {inputText.trim() ? (
                <button
                  type="submit"
                  disabled={isRecording || isTranscribing || isThinking}
                  aria-label="Enviar mensaje"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[#168BFF] hover:bg-[#0D7AE6] text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isTranscribing || isThinking}
                  onClick={() => (isRecording ? stopRecording() : startRecording())}
                  aria-label={isRecording ? 'Detener micrófono' : 'Dictar por micrófono'}
                  className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                    isRecording
                      ? 'bg-rose-500 text-white'
                      : 'bg-sky-50 dark:bg-[#101D32] text-[#168BFF] dark:text-[#00D6C5] hover:bg-sky-100'
                  }`}
                >
                  {isRecording ? (
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </form>

            {/* Primary Circular Glowing Audio Waveform Trigger matching Reference */}
            {!isRecording ? (
              <button
                type="button"
                disabled={isTranscribing || isThinking}
                onClick={() => startRecording()}
                aria-label="Hablar con AI English Tutor"
                className={`w-[50px] h-[50px] rounded-full flex items-center justify-center shrink-0 transition-all ${
                  isTranscribing || isThinking
                    ? 'bg-slate-300 dark:bg-[#172B47] text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-br from-[#168BFF] to-[#00D6C5] text-white shadow-[0_8px_22px_rgba(22,139,255,0.4)] hover:scale-105 active:scale-95'
                }`}
              >
                <AudioLines className="w-6 h-6" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                aria-label="Detener y enviar audio"
                className="w-[50px] h-[50px] rounded-full bg-rose-600 hover:bg-rose-700 text-white flex flex-col items-center justify-center shrink-0 animate-mic-glow"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span className="font-mono text-[10px] font-bold leading-none mt-0.5 tabular-nums">
                  {recordSeconds}s
                </span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
