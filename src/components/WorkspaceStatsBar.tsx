import {
  Check,
  FileSpreadsheet,
  Flame,
  GraduationCap,
  Heart,
  LogIn,
  Moon,
  Sun,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { UserProgress } from '../types/learning';
import { GoogleUserSummary, SpreadsheetInfo } from '../utils/googleSheetsProgress';

interface WorkspaceStatsBarProps {
  progress: UserProgress;
  googleUser: GoogleUserSummary | null;
  spreadsheet: SpreadsheetInfo | null;
  hasUnsyncedChanges: boolean;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onRecoverHearts: () => void;
  onOpenDiagnostic: () => void;
  onRequestSync: () => void;
  onOpenLogin: () => void;
}

export function WorkspaceStatsBar({
  progress,
  googleUser,
  spreadsheet,
  hasUnsyncedChanges,
  onToggleSound,
  onToggleTheme,
  onRecoverHearts,
  onOpenDiagnostic,
  onRequestSync,
  onOpenLogin,
}: WorkspaceStatsBarProps) {
  const goalPct = Math.min(100, Math.round((progress.dailyXp / progress.dailyGoal) * 100));

  return (
    <section
      aria-label="Barra de estado rápida"
      className="bg-white dark:bg-[#172B47]/90 border border-slate-200 dark:border-[#244D68] rounded-2xl px-4 py-3 sm:px-5 transition-colors shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
          {/* CEFR */}
          <button
            type="button"
            onClick={onOpenDiagnostic}
            className="inline-flex items-center gap-1.5 font-mono font-bold text-[#101D32] dark:text-white hover:text-[#168BFF] dark:hover:text-[#00D6C5] transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-[#168BFF] dark:text-[#00D6C5]" aria-hidden="true" />
            <span>MCER {progress.cefrLevel}</span>
          </button>

          <span className="text-slate-300 dark:text-[#2F5D80]" aria-hidden="true">·</span>

          {/* Streak */}
          <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#101D32] dark:text-white tabular-nums">
            <Flame className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
            <span>{progress.streakDays}d</span>
          </div>

          <span className="text-slate-300 dark:text-[#2F5D80]" aria-hidden="true">·</span>

          {/* XP */}
          <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#101D32] dark:text-white tabular-nums">
            <Zap className="w-4 h-4 text-[#00D6C5]" aria-hidden="true" />
            <span>{progress.xp} XP</span>
          </div>

          <span className="text-slate-300 dark:text-[#2F5D80]" aria-hidden="true">·</span>

          {/* Hearts */}
          <div className="inline-flex items-center gap-1.5">
            <Heart
              className={`w-4 h-4 ${
                progress.hearts > 0 ? 'text-rose-500 fill-rose-500' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono font-semibold text-[#101D32] dark:text-white tabular-nums">
              {progress.hearts}/{progress.maxHearts}
            </span>
            {progress.hearts < progress.maxHearts && (
              <button
                type="button"
                onClick={onRecoverHearts}
                className="ml-1 text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5] hover:underline underline-offset-2"
              >
                +Recuperar
              </button>
            )}
          </div>
        </div>

        {/* Daily Goal + Quick Toggles + Google Sheets Sync */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center gap-2.5 min-w-[150px] flex-1 sm:flex-initial">
            <Target className="w-4 h-4 text-[#00D6C5] shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs mb-1 gap-2">
                <span className="text-slate-500 dark:text-slate-300">Meta hoy</span>
                <span className="font-mono font-bold text-[#101D32] dark:text-white tabular-nums">
                  {progress.dailyXp}/{progress.dailyGoal} XP
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-[#101D32] rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-[#168BFF] to-[#00D6C5] rounded-full"
                  initial={false}
                  animate={{ width: `${goalPct}%` }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {googleUser ? (
              <button
                type="button"
                onClick={onRequestSync}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  !spreadsheet || hasUnsyncedChanges
                    ? 'bg-[#168BFF] text-white border-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:text-[#101D32] dark:border-[#00D6C5] dark:hover:bg-[#22EAD9]'
                    : 'bg-slate-50 dark:bg-[#101D32] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#244D68] hover:border-[#00D6C5]/60'
                }`}
              >
                {!spreadsheet ? (
                  <>
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Crear Sheet</span>
                  </>
                ) : hasUnsyncedChanges ? (
                  <>
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Guardar en Sheets</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#00D6C5]" aria-hidden="true" />
                    <span>Sheets al día</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#168BFF] dark:text-[#00D6C5] bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Conectar Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                progress.theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
              }
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors"
            >
              {progress.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-[#168BFF]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {progress.theme === 'dark' ? 'Claro' : 'Oscuro'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={
                progress.soundEffectsEnabled ? 'Silenciar sonido' : 'Activar sonido'
              }
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors"
            >
              {progress.soundEffectsEnabled ? (
                <Volume2 className="w-4 h-4 text-[#00D6C5]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
