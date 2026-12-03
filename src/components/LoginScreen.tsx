import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { ThemeMode } from '../types/learning';
import { GoogleUserSummary } from '../utils/googleSheetsProgress';
import { HvacHexLogo } from './TopBar';

interface LoginScreenProps {
  existingUser: GoogleUserSummary | null;
  displayName: string;
  isSigningIn: boolean;
  errorMessage: string | null;
  theme: ThemeMode;
  onChangeDisplayName: (name: string) => void;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onContinueLocal: () => void;
  onSwitchAccount?: () => void;
}

export function GoogleGIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-5 h-5 shrink-0 block"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

export function LoginScreen({
  existingUser,
  displayName,
  isSigningIn,
  errorMessage,
  theme,
  onChangeDisplayName,
  onToggleTheme,
  onSignIn,
  onContinueLocal,
  onSwitchAccount,
}: LoginScreenProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const initials = (existingUser?.displayName || existingUser?.email || 'H')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F3F7FC] dark:bg-[#101D32] text-[#101D32] dark:text-white flex flex-col transition-colors">
      {/* Minimal Top Header */}
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <HvacHexLogo className="w-8 h-8 shrink-0" />
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#101D32] dark:text-white">
            HVAC English <span className="text-[#168BFF] dark:text-[#00D6C5]">Pro</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={
            theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
          }
          className="min-h-[40px] inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-xl hover:border-[#00D6C5]/60 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
              <span>Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#168BFF]" aria-hidden="true" />
              <span>Oscuro</span>
            </>
          )}
        </button>
      </header>

      {/* Main Split Stage */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Visual & Value Proposition Panel */}
          <section className="lg:col-span-7 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-[#244D68] bg-[#162B4D] text-white min-h-[260px] lg:min-h-[520px] flex flex-col justify-end">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hvac_hero_rooftop_1796186371345.jpg"
                alt="Equipo de ingeniería HVAC en planta industrial"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                className="absolute inset-0 bg-gradient-to-br from-[#101D32] via-[#17365D] to-[#0D5C75]"
                aria-hidden="true"
              />
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#0B1628]/95 via-[#0B1628]/65 to-[#0B1628]/25"
              aria-hidden="true"
            />

            <div className="relative z-10 p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 font-medium">
                <span>Inglés Técnico HVAC</span>
                <span aria-hidden="true">·</span>
                <span>Evaluación MCER</span>
                <span aria-hidden="true">·</span>
                <span>Respaldo en Google Sheets</span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight text-balance">
                Inicia sesión y guarda tu progreso en tu propio Google Sheet
              </h1>

              <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                Cada lección dominada, tu racha diaria, tus puntos XP, tu nivel MCER y tu
                vocabulario técnico SRS se respaldan directamente en tu hoja de cálculo de
                Google Sheets para que puedas revisarlos y retomar tu aprendizaje en cualquier
                momento.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#00D6C5]">
                    Pestaña Resumen
                  </p>
                  <p className="text-xs text-slate-200">
                    XP, racha, nivel MCER y desglose de 7 habilidades.
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#00D6C5]">
                    Historial de Sesiones
                  </p>
                  <p className="text-xs text-slate-200">
                    Registro cronológico con fecha y avance acumulado.
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#00D6C5]">
                    Control Total
                  </p>
                  <p className="text-xs text-slate-200">
                    La hoja vive en tu Google Drive y confirmas antes de guardar.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Sign-In Card */}
          <section className="lg:col-span-5 bg-white dark:bg-[#172B47] border border-slate-200 dark:border-[#244D68] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#168BFF] dark:text-[#00D6C5]">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>Acceso con cuenta de Google</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#101D32] dark:text-white text-balance">
                  {existingUser
                    ? 'Reconecta tu cuenta para sincronizar'
                    : 'Bienvenido a HVAC English Pro'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {existingUser
                    ? 'Confirma tu acceso con Google para leer y guardar tu progreso en Google Sheets.'
                    : 'Inicia sesión con tu cuenta de Google para vincular automáticamente tu hoja de progreso en Google Sheets.'}
                </p>
              </div>

              {existingUser && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68]">
                  <div className="flex items-center gap-3 min-w-0">
                    {existingUser.photoURL && !avatarFailed ? (
                      <img
                        src={existingUser.photoURL}
                        alt={existingUser.displayName || 'Foto de perfil'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-[#244D68]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#168BFF]/15 text-[#168BFF] dark:text-[#00D6C5] font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#101D32] dark:text-white truncate">
                        {existingUser.displayName || 'Usuario Google'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {existingUser.email}
                      </p>
                    </div>
                  </div>
                  {onSwitchAccount && (
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      disabled={isSigningIn}
                      className="text-xs font-semibold text-slate-500 hover:text-[#168BFF] dark:text-slate-400 dark:hover:text-[#00D6C5] whitespace-nowrap shrink-0"
                    >
                      Cambiar
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="login-display-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  ¿Cómo te llamas? (para personalizar tu saludo)
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="login-display-name"
                    type="text"
                    maxLength={50}
                    value={displayName}
                    onChange={(e) => onChangeDisplayName(e.target.value)}
                    placeholder="Ej. Marco Nava"
                    className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101D32] border border-slate-200 dark:border-[#244D68] text-[#101D32] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00D6C5]"
                  />
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-3">
                {/* Official Google Sign-In Material Button Pattern */}
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full min-h-[48px] px-5 py-3 rounded-xl bg-white text-[#1F1F1F] border border-[#747775]/40 hover:bg-[#F8FAFC] hover:border-[#747775]/70 active:scale-[0.99] shadow-sm transition-all flex items-center justify-center gap-3 font-medium text-sm sm:text-base disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168BFF]"
                >
                  <div className="gsi-material-button-content-wrapper flex items-center justify-center gap-3">
                    {isSigningIn ? (
                      <Loader2
                        className="w-5 h-5 animate-spin text-[#168BFF]"
                        aria-hidden="true"
                      />
                    ) : (
                      <div className="gsi-material-button-icon">
                        <GoogleGIcon />
                      </div>
                    )}
                    <span className="gsi-material-button-contents font-semibold">
                      {isSigningIn
                        ? 'Conectando con Google...'
                        : existingUser
                        ? 'Continuar con Google Sheets'
                        : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onContinueLocal}
                  disabled={isSigningIn}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#101D32] hover:bg-slate-100 dark:hover:bg-[#13223A] border border-slate-200 dark:border-[#244D68] transition-colors"
                >
                  Continuar solo en este navegador (sin Google Sheets)
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-[#244D68] space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <ShieldCheck
                  className="w-4 h-4 text-[#00D6C5] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Solo accedemos a las hojas de cálculo que autorices para guardar tu progreso
                  educativo.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Siempre te pediremos confirmación antes de crear o actualizar datos en tu
                  Google Sheet.
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
