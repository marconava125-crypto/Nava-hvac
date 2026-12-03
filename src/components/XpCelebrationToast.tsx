import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, Trophy } from 'lucide-react';

export interface XpCelebrationEvent {
  id: number;
  amount: number;
  reasonEs: string;
}

export function XpCelebrationToast({ event }: { event: XpCelebrationEvent | null }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-20 sm:top-auto sm:bottom-6 right-4 sm:right-6 z-50"
    >
      <AnimatePresence>
        {event && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#101D32] dark:bg-[#172B47] text-white border border-[#00D6C5]/60 shadow-[0_14px_34px_rgba(0,214,197,0.22)]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FFC857]/15 border border-[#FFC857]/40 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#FFC857]" aria-hidden="true" />
            </div>
            <div className="pr-1">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-bold text-[#FFC857] tabular-nums">
                  +{event.amount} XP
                </span>
                <Sparkles className="w-3.5 h-3.5 text-[#00D6C5]" aria-hidden="true" />
              </div>
              <p className="text-xs text-slate-200 font-medium">{event.reasonEs}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
