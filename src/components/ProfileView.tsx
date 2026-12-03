import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  Link2,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Sun,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { GLOSSARY_ITEMS } from '../data/curriculum';
import {
  DailyPlanBlocks,
  Lesson,
  ProfileSubTab,
  UserProgress,
} from '../types/learning';
import { GoogleUserSummary, SpreadsheetInfo } from '../utils/googleSheetsProgress';
import { EngineerAvatar, HvacMascot } from './HvacMascot';
import { ProToolsView, ProToolTab } from './ProToolsView';
import { SrsDictionaryView } from './SrsDictionaryView';

interface ProfileViewProps {
  progress: UserProgress;
  activeTab: ProfileSubTab;
  toolsTab: ProToolTab;
  googleUser: GoogleUserSummary | null;
  spreadsheet: SpreadsheetInfo | null;
  lastSyncedAt: string | null;
  hasUnsyncedChanges: boolean;
  sheetsStatusMessage: string | null;
  onChangeTab: (tab: ProfileSubTab) => void;
  onUpdateDisplayName: (name: string) => void;
  onUpdateDailyGoal: (goal: number) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenDiagnostic: () => void;
  onResetProgress: () => void;
  onReviewSrsCard: (
    termId: string,
    quality: 'forgot' | 'hard' | 'good' | 'easy'
  ) => void;
  onToggleMasteredTerm: (termId: string) => void;
  onCompleteDailyBlock: (block: keyof DailyPlanBlocks) => void;
  onLaunchCustomLesson: (lesson: Lesson, isRecovery?: boolean) => void;
  onEarnXp: (amount: number) => void;
  onRequestSaveToSheets: () => void;
  onRequestCreateNewSheet: () => void;
  onLoadFromSheets: () => void;
  onLinkSpreadsheetByInput: (urlOrId: string) => Promise<void>;
  onOpenLogin: () => void;
  onLogout: () => void;
}

const GOAL_OPTIONS = [40, 60, 90, 120];

export function ProfileView({
  progress,
  activeTab,
  toolsTab,
  googleUser,
  spreadsheet,
  lastSyncedAt,
  hasUnsyncedChanges,
  sheetsStatusMessage,
  onChangeTab,
  onUpdateDisplayName,
  onUpdateDailyGoal,
  onToggleTheme,
  onToggleSound,
  onOpenDiagnostic,
  onResetProgress,
  onReviewSrsCard,
  onToggleMasteredTerm,
  onCompleteDailyBlock,
  onLaunchCustomLesson,
  onEarnXp,
  onRequestSaveToSheets,
  onRequestCreateNewSheet,
  onLoadFromSheets,
  onLinkSpreadsheetByInput,
  onOpenLogin,
  onLogout,
}: ProfileViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [nameInput, setNameInput] = useState(
    progress.displayName || googleUser?.displayName || ''
  );
  const [nameSavedHint, setNameSavedHint] = useState(false);
  const [sheetInput, setSheetInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetInput.trim()) return;
    setLinkError(null);
    setIsLinking(true);
    try {
      await onLinkSpreadsheetByInput(sheetInput);
      setSheetInput('');
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'No se pudo vincular la hoja de cálculo.'
      );
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Profile & Sub-Navigation Switcher */}
      <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {googleUser?.photoURL && !avatarFailed ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName || 'Foto de usuario'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-[#244D68] shrink-0"
              />
            ) : (
              <EngineerAvatar size="lg" />
            )}
            <div>
              <p className="text-xs font-bold text-[#00D6C5]">
                {googleUser?.email
                  ? `${googleUser.email} · MCER ${progress.cefrLevel}`
                  : `Process & Manufacturing Engineer · MCER ${progress.cefrLevel}`}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#101D32] dark:text-white">
                {progress.displayName?.trim() ||
                  googleUser?.displayName ||
                  'Perfil y Herramientas Pro'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                {progress.xp} XP · {progress.masteredLessonIds.length} lecciones dominadas ·{' '}
                {progress.masteredTermIds.length}/36 términos HVAC
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDiagnostic}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#168BFF] hover:bg-[#0D7AE6] rounded-xl shrink-0 self-start sm:self-center"
          >
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            <span>
              {progress.diagnosticCompleted ? 'Recalibrar MCER' : 'Evaluación MCER'}
            </span>
          </button>
        </div>

        {/* 3 Clean Functional Sub-Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-[#244D68]">
          {[
            { id: 'overview' as const, label: 'Ajustes y Meta', icon: User },
            { id: 'srs' as const, label: 'Vocabulario SRS (36)', icon: BookOpen },
            {
              id: 'tools' as const,
              label: 'Taller Pro (Correos · Traductor · Acentos)',
              icon: Wrench,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border transition-colors ${
                  active
                    ? 'bg-[#168BFF] text-white border-[#168BFF]'
                    : 'bg-slate-50 dark:bg-[#101D32] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#244D68]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SUBTAB 1: Profile Settings, Google Sheets Sync, Theme, Daily Goal & Reset */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Google Account & Google Sheets Sync Card */}
          <section className="md:col-span-2 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#168BFF] dark:text-[#00D6C5]">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>Cuenta y Google Sheets</span>
                </div>
                <h2 className="font-display text-lg font-bold text-[#101D32] dark:text-white">
                  Respaldo de progreso en Google Sheets
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {googleUser
                    ? `Conectado como ${googleUser.displayName || googleUser.email}. Tu progreso se guarda en tu propia hoja de cálculo.`
                    : 'Inicia sesión con Google para guardar tu avance, XP, nivel MCER y vocabulario SRS en Google Sheets.'}
                </p>
              </div>

              {googleUser ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-rose-400/70 transition-colors shrink-0 self-start sm:self-center"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white dark:text-[#101D32] bg-[#168BFF] dark:bg-[#00D6C5] rounded-xl shrink-0 self-start sm:self-center"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Iniciar sesión con Google</span>
                </button>
              )}
            </div>

            {googleUser && (
              <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#244D68]">
                {spreadsheet ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-[#101D32] dark:text-white truncate">
                        {spreadsheet.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {lastSyncedAt
                          ? `Último respaldo: ${new Date(lastSyncedAt).toLocaleString('es-MX')}`
                          : 'Hoja vinculada'}
                        {hasUnsyncedChanges ? ' · Cambios pendientes por guardar' : ' · Sincronizado'}
                      </p>
                    </div>

                    <a
                      href={spreadsheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#168BFF] dark:text-[#00D6C5] bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5] transition-colors shrink-0 self-start sm:self-center"
                    >
                      <span>Abrir Google Sheet</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-xs text-slate-600 dark:text-slate-300">
                    Aún no hay una hoja de progreso vinculada en esta cuenta. Crea una hoja nueva o
                    pega el enlace de un Google Sheet existente abajo.
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={spreadsheet ? onRequestSaveToSheets : onRequestCreateNewSheet}
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white dark:text-[#101D32] bg-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:hover:bg-[#22EAD9] rounded-xl transition-colors"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {spreadsheet
                        ? 'Guardar progreso en Google Sheets'
                        : 'Crear hoja de progreso en Google Sheets'}
                    </span>
                  </button>

                  {spreadsheet && (
                    <>
                      <button
                        type="button"
                        onClick={onLoadFromSheets}
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" aria-hidden="true" />
                        <span>Cargar desde Google Sheets</span>
                      </button>

                      <button
                        type="button"
                        onClick={onRequestCreateNewSheet}
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors"
                      >
                        <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                        <span>Crear hoja nueva</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Link existing spreadsheet by URL or ID */}
                <form
                  onSubmit={handleLinkSubmit}
                  className="flex flex-col sm:flex-row gap-2 pt-1"
                >
                  <div className="relative flex-1">
                    <Link2
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={sheetInput}
                      onChange={(e) => setSheetInput(e.target.value)}
                      placeholder="O pega la URL o ID de otro Google Sheet existente..."
                      className="w-full min-h-[42px] pl-10 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00D6C5]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLinking || !sheetInput.trim()}
                    className="min-h-[42px] px-4 py-2 text-xs font-bold text-slate-700 dark:text-white bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/70 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isLinking ? 'Vinculando...' : 'Vincular hoja'}
                  </button>
                </form>

                {linkError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{linkError}</span>
                  </div>
                )}

                {sheetsStatusMessage && (
                  <p className="text-xs font-medium text-[#0F9D8F] dark:text-[#00D6C5]">
                    {sheetsStatusMessage}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#101D32] dark:text-white">
                Tu nombre y meta diaria
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Personaliza cómo te saluda la app y cuántos puntos XP quieres completar al día.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateDisplayName(nameInput.trim());
                setNameSavedHint(true);
                window.setTimeout(() => setNameSavedHint(false), 2000);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                maxLength={50}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Tu nombre (ej. Marco Nava)"
                className="flex-1 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00D6C5]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 text-xs font-bold text-white dark:text-[#101D32] bg-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:hover:bg-[#22EAD9] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {nameSavedHint ? '¡Guardado!' : 'Guardar nombre'}
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-1">
              {GOAL_OPTIONS.map((goal) => {
                const active = progress.dailyGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => onUpdateDailyGoal(goal)}
                    className={`min-h-[44px] px-4 py-2 text-xs font-mono font-bold rounded-xl border transition-colors tabular-nums ${
                      active
                        ? 'bg-[#00D6C5] text-[#101D32] border-[#00D6C5]'
                        : 'bg-slate-50 dark:bg-[#101D32] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#244D68]'
                    }`}
                  >
                    {goal} XP/día
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#101D32] dark:text-white">
                Apariencia y Audio
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Alterna entre modo oscuro marino o modo claro y activa o silencia efectos.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 dark:text-white bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
              >
                {progress.theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
                    <span>Cambiar a Modo Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#168BFF]" aria-hidden="true" />
                    <span>Cambiar a Modo Oscuro</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 dark:text-white bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
              >
                {progress.soundEffectsEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-[#00D6C5]" aria-hidden="true" />
                    <span>Efectos: Activados</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    <span>Efectos: Silenciados</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <section className="md:col-span-2 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <HvacMascot
              size="sm"
              speechEs={
                googleUser
                  ? 'Tu progreso local se guarda al instante y puedes respaldarlo en tu Google Sheet cuando quieras.'
                  : 'Tu progreso, tarjetas SRS y errores se guardan automáticamente en este navegador.'
              }
            />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl shrink-0 self-start sm:self-center"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reiniciar progreso</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="min-h-[44px] px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
                >
                  Confirmar reinicio
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl"
                >
                  Cancelar
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUBTAB 2: Spaced Repetition Vocabulary & HVAC Dictionary */}
      {activeTab === 'srs' && (
        <SrsDictionaryView
          items={GLOSSARY_ITEMS}
          srsCards={progress.srsCards}
          masteredTermIds={progress.masteredTermIds}
          onReviewSrsCard={onReviewSrsCard}
          onToggleMastered={onToggleMasteredTerm}
          onCompleteVocabBlock={() => onCompleteDailyBlock('vocab5m')}
        />
      )}

      {/* SUBTAB 3: ProTools (Email Generator, 3-Register Translator, Accent Listening Lab, Mistakes) */}
      {activeTab === 'tools' && (
        <ProToolsView
          key={toolsTab}
          progress={progress}
          initialTab={toolsTab}
          onLaunchCustomLesson={onLaunchCustomLesson}
          onCompleteDailyBlock={onCompleteDailyBlock}
          onEarnXp={onEarnXp}
        />
      )}
    </div>
  );
}
