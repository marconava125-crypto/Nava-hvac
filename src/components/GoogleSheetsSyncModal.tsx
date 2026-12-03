import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { UserProgress } from '../types/learning';
import {
  PROGRESS_SPREADSHEET_NAME,
  SpreadsheetInfo,
  TAB_HISTORY,
  TAB_STATE,
  TAB_SUMMARY,
} from '../utils/googleSheetsProgress';

export type SyncConfirmAction =
  | {
      kind: 'create';
      eventLabel: string;
    }
  | {
      kind: 'update';
      spreadsheet: SpreadsheetInfo;
      eventLabel: string;
    }
  | {
      kind: 'restore';
      spreadsheet: SpreadsheetInfo;
      cloudProgress: UserProgress;
      lastSyncedAt: string | null;
    };

interface GoogleSheetsSyncModalProps {
  action: SyncConfirmAction;
  localProgress: UserProgress;
  userEmail: string | null;
  isProcessing: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function GoogleSheetsSyncModal({
  action,
  localProgress,
  userEmail,
  isProcessing,
  errorMessage,
  onConfirm,
  onCancel,
}: GoogleSheetsSyncModalProps) {
  const isCreate = action.kind === 'create';
  const isUpdate = action.kind === 'update';
  const isRestore = action.kind === 'restore';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-sync-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl animate-subtle-pop">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#00D6C5]/15 text-[#0F9D8F] dark:text-[#00D6C5] flex items-center justify-center shrink-0">
              {isRestore ? (
                <RefreshCw className="w-5 h-5" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="sheets-sync-title"
                className="font-display text-lg font-bold text-[#101D32] dark:text-white"
              >
                {isCreate && 'Crear hoja de progreso en Google Sheets'}
                {isUpdate && 'Confirmar guardado en Google Sheets'}
                {isRestore && 'Cargar progreso desde Google Sheets'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                {userEmail ?? 'Cuenta de Google conectada'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="Cerrar diálogo"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#101D32] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body description */}
        {isCreate && (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-200">
            <p>
              Se creará una nueva hoja de cálculo en tu Google Drive llamada{' '}
              <strong className="text-[#101D32] dark:text-white">
                {PROGRESS_SPREADSHEET_NAME}
              </strong>{' '}
              con estas pestañas:
            </p>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-xs space-y-1.5">
              <p>
                <strong className="text-[#101D32] dark:text-white">{TAB_SUMMARY}:</strong>{' '}
                Resumen actual de XP, nivel MCER, racha y habilidades.
              </p>
              <p>
                <strong className="text-[#101D32] dark:text-white">{TAB_HISTORY}:</strong>{' '}
                Bitácora de cada avance guardado.
              </p>
              <p>
                <strong className="text-[#101D32] dark:text-white">{TAB_STATE}:</strong>{' '}
                Respaldo completo para restaurar lecciones, tarjetas SRS y errores.
              </p>
            </div>
          </div>
        )}

        {isUpdate && (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-200">
            <p>
              Se actualizará tu hoja{' '}
              <strong className="text-[#101D32] dark:text-white">
                {action.spreadsheet.title}
              </strong>{' '}
              ({TAB_SUMMARY}, {TAB_STATE}) y se agregará un nuevo registro en{' '}
              <strong className="text-[#101D32] dark:text-white">{TAB_HISTORY}</strong>{' '}
              ({action.eventLabel}).
            </p>
            <a
              href={action.spreadsheet.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5] hover:underline"
            >
              <span>Abrir hoja actual en Google Sheets</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        {isRestore && (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-200">
            <p>
              Se encontró progreso guardado en{' '}
              <strong className="text-[#101D32] dark:text-white">
                {action.spreadsheet.title}
              </strong>
              . Si confirmas, reemplazará el progreso local actual de este navegador.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] space-y-1">
                <p className="font-bold text-[#00D6C5]">En Google Sheets</p>
                <p className="font-mono tabular-nums text-[#101D32] dark:text-white">
                  {action.cloudProgress.xp} XP · MCER {action.cloudProgress.cefrLevel}
                </p>
                <p className="text-slate-500 dark:text-slate-300 tabular-nums">
                  {action.cloudProgress.masteredLessonIds.length} lecciones ·{' '}
                  {action.cloudProgress.masteredTermIds.length} términos
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] space-y-1">
                <p className="font-bold text-slate-500 dark:text-slate-300">
                  En este navegador
                </p>
                <p className="font-mono tabular-nums text-[#101D32] dark:text-white">
                  {localProgress.xp} XP · MCER {localProgress.cefrLevel}
                </p>
                <p className="text-slate-500 dark:text-slate-300 tabular-nums">
                  {localProgress.masteredLessonIds.length} lecciones ·{' '}
                  {localProgress.masteredTermIds.length} términos
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Snapshot of data to be written (for create / update) */}
        {(isCreate || isUpdate) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">XP Total</p>
              <p className="font-mono font-bold text-[#101D32] dark:text-white tabular-nums">
                {localProgress.xp} XP
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Nivel</p>
              <p className="font-mono font-bold text-[#101D32] dark:text-white">
                MCER {localProgress.cefrLevel}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Racha</p>
              <p className="font-mono font-bold text-[#101D32] dark:text-white tabular-nums">
                {localProgress.streakDays} días
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Lecciones</p>
              <p className="font-mono font-bold text-[#101D32] dark:text-white tabular-nums">
                {localProgress.masteredLessonIds.length} dominadas
              </p>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] rounded-xl hover:bg-slate-200/70 dark:hover:bg-[#13223A] transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold text-white dark:text-[#101D32] bg-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:hover:bg-[#22EAD9] rounded-xl transition-colors disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Guardando en Sheets...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isCreate && 'Confirmar y crear hoja'}
                  {isUpdate && 'Confirmar y guardar'}
                  {isRestore && 'Cargar progreso de Google Sheets'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
