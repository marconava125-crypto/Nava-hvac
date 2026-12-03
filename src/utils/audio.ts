// Browser Web Speech API, Gemini TTS audio player, and MediaRecorder microphone capture
import { postJsonSafe } from './api';

let audioCtx: AudioContext | null = null;
let currentWavAudio: HTMLAudioElement | null = null;
let activeEndCallback: (() => void) | null = null;
let activePlaybackId = 0;
const ttsCache = new Map<string, string>();

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function stopAllSpeech(): void {
  activePlaybackId += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentWavAudio) {
    currentWavAudio.onended = null;
    currentWavAudio.onerror = null;
    currentWavAudio.pause();
    currentWavAudio.currentTime = 0;
    currentWavAudio = null;
  }
  if (activeEndCallback) {
    const cb = activeEndCallback;
    activeEndCallback = null;
    cb();
  }
}

export function speakEnglish(
  text: string,
  rate = 1.0,
  callbacks?: SpeechCallbacks,
  existingRequestId?: number
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onEnd?.();
    return;
  }
  try {
    if (existingRequestId === undefined) {
      stopAllSpeech();
    } else if (existingRequestId !== activePlaybackId) {
      return;
    }
    const reqId = existingRequestId ?? activePlaybackId;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && v.localService) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en'));

    if (preferred) {
      utterance.voice = preferred;
    }

    activeEndCallback = callbacks?.onEnd ?? null;
    utterance.onstart = () => {
      if (reqId === activePlaybackId) {
        callbacks?.onStart?.();
      }
    };
    utterance.onend = () => {
      if (reqId === activePlaybackId && activeEndCallback) {
        const cb = activeEndCallback;
        activeEndCallback = null;
        cb();
      }
    };
    utterance.onerror = () => {
      if (reqId === activePlaybackId && activeEndCallback) {
        const cb = activeEndCallback;
        activeEndCallback = null;
        cb();
      }
    };

    callbacks?.onStart?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    callbacks?.onEnd?.();
  }
}

export interface TtsVoiceOptions {
  voiceName?: string;
  accentStyle?: 'us_midwest' | 'us_fast' | 'british_intl' | 'slow_clear';
}

export async function speakNaturalAiOrLocal(
  text: string,
  rate: 'normal' | 'slow' = 'normal',
  callbacks?: SpeechCallbacks,
  voiceOptions?: TtsVoiceOptions
): Promise<void> {
  if (typeof window === 'undefined') return;
  const voiceKey = voiceOptions?.voiceName ?? 'Kore';
  const styleKey = voiceOptions?.accentStyle ?? 'default';
  const key = `${rate}:${voiceKey}:${styleKey}:${text.trim()}`;

  stopAllSpeech();
  const reqId = activePlaybackId;

  try {
    let base64 = ttsCache.get(key);
    if (!base64) {
      const { ok, data } = await postJsonSafe<{ audioBase64?: string }>(
        '/api/coach/tts',
        {
          text,
          rate,
          voiceName: voiceOptions?.voiceName,
          accentStyle: voiceOptions?.accentStyle,
        },
        'TTS unavailable',
        12000
      );
      if (reqId !== activePlaybackId) {
        return;
      }
      if (!ok || !data.audioBase64) {
        throw new Error('TTS unavailable');
      }
      base64 = data.audioBase64.replace(/\s+/g, '');
      ttsCache.set(key, base64);
    }

    if (reqId !== activePlaybackId) {
      return;
    }

    const audio = new Audio(`data:audio/wav;base64,${base64}`);
    currentWavAudio = audio;
    activeEndCallback = callbacks?.onEnd ?? null;

    audio.onended = () => {
      if (currentWavAudio === audio) {
        currentWavAudio = null;
      }
      if (reqId === activePlaybackId && activeEndCallback) {
        const cb = activeEndCallback;
        activeEndCallback = null;
        cb();
      }
    };
    audio.onerror = () => {
      if (currentWavAudio === audio) {
        currentWavAudio = null;
      }
      if (reqId === activePlaybackId && activeEndCallback) {
        const cb = activeEndCallback;
        activeEndCallback = null;
        cb();
      }
    };

    callbacks?.onStart?.();
    await audio.play();
  } catch {
    if (reqId !== activePlaybackId) {
      return;
    }
    // Fallback gracefully to browser Web Speech API
    speakEnglish(text, rate === 'slow' ? 0.72 : 0.98, callbacks, reqId);
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function getBestRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    } catch {
      // Ignore unsupported query
    }
  }
  return '';
}

export function playFeedbackTone(kind: 'correct' | 'wrong' | 'complete', enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (kind === 'correct') {
      const notes = [523.25, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.24);
      });
    } else if (kind === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (kind === 'complete') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.001, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.3);
      });
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export interface LiveSpeechSession {
  getTranscript: () => string;
  stop: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function startBrowserSpeechBackup(
  onUpdate?: (liveText: string) => void
): LiveSpeechSession | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;

  try {
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    let latest = '';
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res && res[0]?.transcript) {
          parts.push(res[0].transcript);
        }
      }
      latest = parts.join(' ').trim();
      onUpdate?.(latest);
    };
    recognition.onerror = () => {
      // Ignore if browser speech service is unavailable; MediaRecorder + server handles it
    };
    recognition.start();

    return {
      getTranscript: () => latest,
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors
        }
      },
    };
  } catch {
    return null;
  }
}

