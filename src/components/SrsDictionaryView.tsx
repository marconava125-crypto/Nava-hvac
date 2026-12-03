import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  RotateCcw,
  Search,
  Turtle,
  Volume2,
} from 'lucide-react';
import { GlossaryItem, SrsCardState } from '../types/learning';
import { speakNaturalAiOrLocal } from '../utils/audio';
import { getTodayIso } from '../utils/storage';

interface SrsDictionaryViewProps {
  items: GlossaryItem[];
  srsCards: Record<string, SrsCardState>;
  masteredTermIds: string[];
  onReviewSrsCard: (
    termId: string,
    quality: 'forgot' | 'hard' | 'good' | 'easy'
  ) => void;
  onToggleMastered: (termId: string) => void;
  onCompleteVocabBlock: () => void;
}

export function SrsDictionaryView({
  items,
  srsCards,
  masteredTermIds,
  onReviewSrsCard,
  onToggleMastered,
  onCompleteVocabBlock,
}: SrsDictionaryViewProps) {
  const [subTab, setSubTab] = useState<'srs' | 'dictionary'>('srs');
  const [revealed, setRevealed] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [deckIndex, setDeckIndex] = useState(0);

  // Dictionary filters
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [onlyLapses, setOnlyLapses] = useState(false);

  const today = getTodayIso();

  // Build prioritized SM-2 deck: due cards ordered with highest lapses (most forgotten) first
  const dueQueue = useMemo(() => {
    const base = practiceAllMode
      ? items
      : items.filter((item) => {
          const card = srsCards[item.id];
          return !card || card.nextReviewDate <= today;
        });

    return [...base].sort((a, b) => {
      const cardA = srsCards[a.id];
      const cardB = srsCards[b.id];
      const lapsesA = cardA?.lapses ?? 0;
      const lapsesB = cardB?.lapses ?? 0;
      if (lapsesA !== lapsesB) return lapsesB - lapsesA;
      const repsA = cardA?.repetitions ?? 0;
      const repsB = cardB?.repetitions ?? 0;
      return repsA - repsB;
    });
  }, [items, srsCards, today, practiceAllMode]);

  const activeCard = dueQueue[deckIndex % Math.max(1, dueQueue.length)];
  const activeCardState = activeCard ? srsCards[activeCard.id] : undefined;

  const lapsesTotalCount = useMemo(
    () => items.filter((it) => (srsCards[it.id]?.lapses ?? 0) > 0).length,
    [items, srsCards]
  );

  const categories = useMemo(() => {
    const cats = Array.from(new Set(items.map((i) => i.category)));
    return ['Todas', ...cats];
  }, [items]);

  const filteredDictionary = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch =
        selectedCategory === 'Todas' || item.category === selectedCategory;
      const lapseMatch = !onlyLapses || (srsCards[item.id]?.lapses ?? 0) > 0;
      const qMatch =
        !q ||
        item.en.toLowerCase().includes(q) ||
        item.es.toLowerCase().includes(q) ||
        item.hvacExampleEn.toLowerCase().includes(q) ||
        item.synonyms.some((s) => s.toLowerCase().includes(q));
      return catMatch && lapseMatch && qMatch;
    });
  }, [items, query, selectedCategory, onlyLapses, srsCards]);

  const gradeLockRef = useRef(false);

  useEffect(() => {
    gradeLockRef.current = false;
  }, [activeCard?.id, revealed, deckIndex]);

  const handleGrade = (quality: 'forgot' | 'hard' | 'good' | 'easy') => {
    if (!activeCard || !revealed || gradeLockRef.current) return;
    gradeLockRef.current = true;
    onReviewSrsCard(activeCard.id, quality);
    const nextCount = sessionReviewed + 1;
    setSessionReviewed(nextCount);
    if (nextCount >= 5) {
      onCompleteVocabBlock();
    }
    setRevealed(false);
    if (quality === 'forgot') {
      setDeckIndex((i) => (dueQueue.length > 1 ? (i + 1) % dueQueue.length : 0));
    } else if (practiceAllMode) {
      setDeckIndex((i) => (i + 1) % Math.max(1, dueQueue.length));
    } else {
      setDeckIndex(0);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <section className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="font-display text-2xl font-bold text-[#0B172A] dark:text-white">
              Vocabulario HVAC y Repaso Espaciado (SM-2)
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              El algoritmo prioriza automáticamente las palabras que más olvidas y refuerza sinónimos, fonética y diálogo real en planta.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl self-start shrink-0">
            <button
              type="button"
              onClick={() => setSubTab('srs')}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                subTab === 'srs'
                  ? 'bg-white dark:bg-[#0F1C2E] text-[#0B172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B172A] dark:hover:text-white'
              }`}
            >
              Repaso Espaciado ({dueQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('dictionary')}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                subTab === 'dictionary'
                  ? 'bg-white dark:bg-[#0F1C2E] text-[#0B172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B172A] dark:hover:text-white'
              }`}
            >
              Diccionario ({items.length})
            </button>
          </div>
        </div>

        {/* Clean numerical summary strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
          <span>
            Pendientes hoy:{' '}
            <strong className="font-mono text-[#0B172A] dark:text-white tabular-nums">
              {dueQueue.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Con olvidos frecuentes:{' '}
            <strong className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
              {lapsesTotalCount}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Dominados:{' '}
            <strong className="font-mono text-teal-700 dark:text-teal-400 tabular-nums">
              {masteredTermIds.length}/{items.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Revisados en esta sesión:{' '}
            <strong className="font-mono text-sky-700 dark:text-sky-400 tabular-nums">
              {sessionReviewed}
            </strong>
          </span>
        </div>
      </section>

      {/* Sub-tab 1: Active SM-2 Flashcard Session */}
      {subTab === 'srs' && (
        <section className="max-w-3xl mx-auto">
          {dueQueue.length === 0 ? (
            <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-[#0B172A] dark:text-white">
                  ¡Repaso del día completado!
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Ya cubriste todos tus términos pendientes de hoy según el calendario SM-2.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPracticeAllMode(true);
                  setDeckIndex(0);
                  setRevealed(false);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B172A] hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 rounded-xl transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Practicar todo el mazo ({items.length} términos)</span>
              </button>
            </div>
          ) : activeCard ? (
            <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6">
              {/* Card Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {activeCard.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Registro: {activeCard.register}</span>
                  {(activeCardState?.lapses ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        Prioritario ({activeCardState?.lapses} olvidos)
                      </span>
                    </>
                  )}
                </div>
                <span className="font-mono tabular-nums">
                  {activeCardState
                    ? `Intervalo actual: ${activeCardState.intervalDays}d`
                    : 'Término nuevo'}
                </span>
              </div>

              {/* Front of Card */}
              <div className="py-5 text-center space-y-3 border-y border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B172A] dark:text-white">
                  {activeCard.en}
                </h2>
                <p className="font-mono text-sm text-slate-500 dark:text-slate-400">
                  {activeCard.phonetic}
                </p>

                <div className="flex items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(activeCard.en, 'normal')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-xl transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Escuchar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakNaturalAiOrLocal(activeCard.en, 'slow')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#07111E] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Turtle className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>0.7x</span>
                  </button>
                </div>
              </div>

              {/* Reveal or Revealed Details */}
              {!revealed ? (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Mostrar significado, ejemplos y sinónimos</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-5 animate-subtle-pop">
                  <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Significado en español
                      </p>
                      <p className="font-display text-lg font-bold text-[#0B172A] dark:text-white mt-0.5">
                        {activeCard.es}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Contexto técnico HVAC
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakNaturalAiOrLocal(activeCard.hvacExampleEn, 'normal')
                            }
                            aria-label="Escuchar ejemplo técnico"
                            className="p-1.5 text-sky-700 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-950/60 rounded-lg"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          “{activeCard.hvacExampleEn}”
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Diálogo real en planta
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakNaturalAiOrLocal(
                                activeCard.workplaceDialogueEn,
                                'normal'
                              )
                            }
                            aria-label="Escuchar diálogo de planta"
                            className="p-1.5 text-sky-700 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-950/60 rounded-lg"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          “{activeCard.workplaceDialogueEn}”
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Sinónimos útiles:{' '}
                      </span>
                      <span>{activeCard.synonyms.join(' · ')}</span>
                    </div>
                  </div>

                  {/* SM-2 Rating Buttons */}
                  <div className="space-y-2.5">
                    <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                      ¿Qué tan bien recordaste este término? (El sistema ajustará la próxima fecha)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleGrade('forgot')}
                        className="min-h-[48px] px-3 py-2.5 text-xs font-semibold text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-xl transition-colors"
                      >
                        Olvidé (Hoy)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGrade('hard')}
                        className="min-h-[48px] px-3 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-xl transition-colors"
                      >
                        Difícil (+1 día)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGrade('good')}
                        className="min-h-[48px] px-3 py-2.5 text-xs font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 rounded-xl transition-colors"
                      >
                        Bien (Normal)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGrade('easy')}
                        className="min-h-[48px] px-3 py-2.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/50 rounded-xl transition-colors"
                      >
                        Fácil (+Intervalo)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* Sub-tab 2: Full Searchable HVAC Engineering Dictionary */}
      {subTab === 'dictionary' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar término técnico, sinónimo o traducción (ej. brazing, ECN, chiller, SMED)..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-[#07111E] text-[#0B172A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="button"
                onClick={() => setOnlyLapses((v) => !v)}
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  onlyLapses
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                    : 'bg-white dark:bg-[#07111E] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Solo difíciles ({lapsesTotalCount})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0B172A] dark:bg-sky-600 text-white border-[#0B172A] dark:border-sky-500'
                        : 'bg-white dark:bg-[#07111E] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:text-[#0B172A] dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredDictionary.length === 0 ? (
            <div className="bg-white dark:bg-[#0F1C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No encontramos términos con esos filtros.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDictionary.map((item) => {
                const isMastered = masteredTermIds.includes(item.id);
                const card = srsCards[item.id];
                return (
                  <article
                    key={item.id}
                    className={`bg-white dark:bg-[#0F1C2E] border rounded-2xl p-5 flex flex-col justify-between space-y-4 transition-colors ${
                      isMastered
                        ? 'border-teal-400/70 dark:border-teal-700 bg-teal-50/20 dark:bg-teal-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.category} · {item.register}
                          </p>
                          <h2 className="font-display text-lg font-bold text-[#0B172A] dark:text-white mt-0.5">
                            {item.en}
                          </h2>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.phonetic}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakNaturalAiOrLocal(item.en, 'normal')}
                            aria-label={`Escuchar ${item.en}`}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-xl transition-colors"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => speakNaturalAiOrLocal(item.en, 'slow')}
                            aria-label={`Escuchar ${item.en} lento`}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                          >
                            <Turtle className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                        {item.es}
                      </p>

                      <div className="bg-slate-50 dark:bg-[#07111E] border border-slate-100 dark:border-slate-800 rounded-xl p-3 space-y-2 text-xs">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Ejemplo HVAC:{' '}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            “{item.hvacExampleEn}”
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Diálogo:{' '}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">
                            “{item.workplaceDialogueEn}”
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Sinónimos: {item.synonyms.join(' · ')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {card
                          ? `Intervalo ${card.intervalDays}d · ${card.lapses} olvidos`
                          : 'Sin repasar aún'}
                      </span>

                      <button
                        type="button"
                        onClick={() => onToggleMastered(item.id)}
                        className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-xl border transition-colors ${
                          isMastered
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white dark:bg-[#07111E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isMastered ? 'Dominada' : 'Marcar dominada'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
