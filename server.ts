import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(apiVersion?: 'v1' | 'v1beta'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableModelError(error: unknown): boolean {
  const errObj = error as { status?: number; statusCode?: number; message?: string; name?: string };
  const code = errObj.statusCode || errObj.status || 0;
  const msg = String(errObj.message || '');
  return (
    code === 404 ||
    code === 429 ||
    code === 503 ||
    code === 500 ||
    code === 504 ||
    errObj.name === 'TimeoutError' ||
    msg.includes('TIMEOUT') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`TIMEOUT: ${label} exceeded ${ms}ms`);
      err.name = 'TimeoutError';
      (err as Error & { statusCode?: number }).statusCode = 504;
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function safeParseGeminiJson<T = Record<string, unknown>>(rawText?: string): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

async function generateTextWithFallback(
  buildParams: (
    model: string,
    isFallback: boolean
  ) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  const candidates = [
    { model: 'gemini-4-hydrogen', isFallback: false, attempts: 1, timeoutMs: 10000 },
    { model: 'gemini-3.1-flash-lite', isFallback: true, attempts: 1, timeoutMs: 12000 },
  ];
  const ai = getGeminiClient();
  let lastError: unknown;

  for (const cfg of candidates) {
    for (let attempt = 0; attempt < cfg.attempts; attempt++) {
      try {
        return await withTimeout(
          ai.models.generateContent(buildParams(cfg.model, cfg.isFallback)),
          cfg.timeoutMs,
          cfg.model
        );
      } catch (error) {
        lastError = error;
        if (!isRetryableModelError(error)) {
          throw error;
        }
        if (attempt === 0 && cfg.attempts > 1) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }
  }
  throw lastError;
}

function handleApiError(res: Response, error: unknown, fallbackMsg: string) {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj.statusCode || errObj.status || 500;
  const rawMessage = errObj.message || fallbackMsg;

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return res.status(500).json({
      error:
        'Falta configurar GEMINI_API_KEY en Settings > Secrets para usar las funciones de IA.',
    });
  }
  if (status === 403 || status === 401 || rawMessage.includes('API_KEY_INVALID')) {
    return res.status(status).json({
      error:
        'La clave de Gemini no es válida o no tiene permisos. Revisa Settings > Secrets.',
    });
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error:
        'Se alcanzó el límite temporal de solicitudes. Intenta de nuevo en unos segundos.',
    });
  }
  if (
    status === 503 ||
    status === 504 ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('high demand') ||
    rawMessage.includes('TIMEOUT')
  ) {
    return res.status(status === 504 ? 504 : 503).json({
      error:
        'El tutor IA está experimentando alta demanda en este momento. Toca intentar de nuevo en unos segundos.',
    });
  }

  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: fallbackMsg,
    detail: rawMessage,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // 1. Transcribe recorded user speech (tries v1beta transcribe + multimodal audio fallback)
  app.post('/api/speaking/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'No se recibió audio para transcribir.' });
      }

      const rawMime =
        typeof mimeType === 'string' && mimeType.startsWith('audio/')
          ? mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/mp4';
      const cleanMime =
        rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' ? 'audio/mp4' : rawMime;

      const audioPart = {
        inlineData: {
          mimeType: cleanMime,
          data: audioBase64,
        },
      };
      const promptPart = {
        text: 'Transcribe the spoken words from this audio clip faithfully. The speaker is a Spanish-speaking HVAC engineer practicing English. Return ONLY the exact words spoken (no commentary, no quotes). If there is only silence or background noise with no speech, return an empty string.',
      };

      const attempts: Array<{ apiVersion?: 'v1' | 'v1beta'; model: string }> = [
        { apiVersion: 'v1beta', model: 'gemini-3.5-transcribe' },
        { model: 'gemini-4-hydrogen' },
        { model: 'gemini-3.1-flash-lite' },
      ];

      let responseText: string | undefined;
      let lastError: unknown;

      for (const cfg of attempts) {
        try {
          const ai = getGeminiClient(cfg.apiVersion);
          const response = await withTimeout(
            ai.models.generateContent({
              model: cfg.model,
              contents: { parts: [audioPart, promptPart] },
            }),
            15000,
            cfg.model
          );
          responseText = response.text ?? '';
          lastError = undefined;
          break;
        } catch (err) {
          lastError = err;
          if (!isRetryableModelError(err)) {
            throw err;
          }
        }
      }

      if (lastError) {
        throw lastError;
      }

      const transcript = (responseText ?? '').trim();
      return res.json({ transcript });
    } catch (error) {
      return handleApiError(res, error, 'No se pudo transcribir el audio.');
    }
  });

  // 2. Evaluate pronunciation & technical clarity (5-dimension breakdown)
  app.post('/api/speaking/evaluate', async (req: Request, res: Response) => {
    try {
      const { targetEn, spokenText, contextEs } = req.body as {
        targetEn?: string;
        spokenText?: string;
        contextEs?: string;
      };

      if (!targetEn || !spokenText) {
        return res
          .status(400)
          .json({ error: 'Falta la frase objetivo o el texto hablado.' });
      }

      const response = await generateTextWithFallback((model, isFallback) => ({
        model,
        contents: `Target HVAC/Manufacturing English phrase: "${targetEn}"
Context in Spanish: "${contextEs ?? ''}"
Transcribed speech from learner: "${spokenText}"

Evaluate the learner's speaking performance across 5 professional communication dimensions. Do NOT penalize a natural Latin American accent—focus on whether a US HVAC engineering team clearly understands the technical terms, grammar, and intent.`,
        config: {
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          systemInstruction:
            'You are an encouraging US HVAC & Manufacturing English pronunciation coach for Spanish-speaking engineers. Provide actionable feedback in Spanish without being overly strict on native accent.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: {
                type: Type.STRING,
                description: 'One of: "correct", "almost", or "retry".',
              },
              overallScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              technicalTermsScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              clarityScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              fluencyScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              intonationScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              comprehensibilityScore: { type: Type.INTEGER, description: 'Score from 0 to 100.' },
              feedbackEs: {
                type: Type.STRING,
                description: 'Constructive evaluation in Spanish.',
              },
              tipEs: {
                type: Type.STRING,
                description: 'Specific tip on a key technical word or rhythm.',
              },
              correctedEn: {
                type: Type.STRING,
                description: 'Clean target English sentence.',
              },
            },
            required: [
              'status',
              'overallScore',
              'technicalTermsScore',
              'clarityScore',
              'fluencyScore',
              'intonationScore',
              'comprehensibilityScore',
              'feedbackEs',
              'tipEs',
              'correctedEn',
            ],
          },
        },
      }));

      const parsed = safeParseGeminiJson(response.text);
      return res.json(parsed);
    } catch (error) {
      return handleApiError(res, error, 'No se pudo evaluar tu pronunciación.');
    }
  });

  // 3. Conversational US HVAC Coworker & Leadership Coach
  app.post('/api/coach/chat', async (req: Request, res: Response) => {
    try {
      const { scenarioTitle, scenarioPrompt, cefrLevel, history, userMessage, inputMode } =
        req.body as {
          scenarioTitle?: string;
          scenarioPrompt?: string;
          cefrLevel?: string;
          history?: Array<{ role: 'user' | 'assistant'; text: string }>;
          userMessage?: string;
          inputMode?: 'voice' | 'text';
        };

      if (!userMessage || typeof userMessage !== 'string') {
        return res.status(400).json({ error: 'Escribe o di un mensaje para continuar.' });
      }

      const safeHistory = Array.isArray(history) ? history.slice(-10) : [];
      const historyBlock = safeHistory
        .map((m) => `${m.role === 'user' ? 'Engineer' : 'US_Colleague'}: ${m.text}`)
        .join('\n');

      const level = cefrLevel || 'B1';
      const modeLabel = inputMode === 'voice' ? 'spoken aloud via microphone' : 'typed in chat';

      const response = await generateTextWithFallback((model, isFallback) => ({
        model,
        contents: `Scenario: ${scenarioTitle ?? 'HVAC Engineering Meeting'}
Roleplay setting: ${scenarioPrompt ?? 'You are a US HVAC Engineering colleague.'}
Learner CEFR Level: ${level}
Input mode: ${modeLabel}
Recent dialogue:
${historyBlock || '(Conversation just started)'}

Latest message from the Spanish-speaking Process Engineer: "${userMessage}"

Stay in character as a professional US coworker/manager/client, keep the technical conversation moving naturally, and evaluate the engineer's latest message constructively.`,
        config: {
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          systemInstruction: `You are a real US HVAC manufacturing colleague/manager helping a Spanish-speaking Process Engineer practice workplace English.
Adapt your vocabulary and sentence complexity to CEFR level ${level}. Do NOT invent fake HVAC equipment specs.
Return JSON with:
1. replyEn: Natural US workplace English reply (1-3 concise sentences + 1 natural follow-up question to keep the dialogue flowing).
2. replyEs: Spanish translation of replyEn.
3. correction:
   - hasMistake: boolean (true if there is a grammar/vocab error, unnatural phrasing, or Spanish/Spanglish).
   - errorSummaryEs: short label in Spanish of the issue (or "Excelente claridad técnica" if none).
   - whyWrongEs: brief explanation in Spanish of why it sounds unnatural or incorrect (or what worked well).
   - whyBullets: array of 1-3 short crisp transformation bullets like "check → checked (past simple)" or "make a report → made a report" (if hasMistake is false, give 1 positive takeaway bullet).
   - tipOfDayEs: 1 short, high-value Spanish micro-lesson tip ("Tip del día") connected to the grammar or HVAC vocabulary in this turn, including 1-2 short English examples (e.g. "En pasado simple, muchos verbos cambian: I check → I checked | I make → I made").
   - pronunciationTipEs: concise, practical tip in Spanish on how to pronounce a key HVAC/business word or rhythm from correctedEn/phraseToRepeatEn (e.g. syllable stress or connected speech; if inputMode was voice, acknowledge vocal clarity).
   - correctedEn: grammatically correct English version of what the engineer meant.
   - professionalAltEn: an even more natural, executive/engineering phrasing used in US HVAC companies.
   - phraseToRepeatEn: a short crisp sentence (under 14 words) from correctedEn or professionalAltEn for the learner to practice saying aloud.
4. suggestedReplies: 2 realistic next-turn English phrases.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyEn: { type: Type.STRING },
              replyEs: { type: Type.STRING },
              correction: {
                type: Type.OBJECT,
                properties: {
                  hasMistake: { type: Type.BOOLEAN },
                  errorSummaryEs: { type: Type.STRING },
                  whyWrongEs: { type: Type.STRING },
                  whyBullets: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  tipOfDayEs: { type: Type.STRING },
                  pronunciationTipEs: { type: Type.STRING },
                  correctedEn: { type: Type.STRING },
                  professionalAltEn: { type: Type.STRING },
                  phraseToRepeatEn: { type: Type.STRING },
                },
                required: [
                  'hasMistake',
                  'errorSummaryEs',
                  'whyWrongEs',
                  'whyBullets',
                  'tipOfDayEs',
                  'pronunciationTipEs',
                  'correctedEn',
                  'professionalAltEn',
                  'phraseToRepeatEn',
                ],
              },
              suggestedReplies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['replyEn', 'replyEs', 'correction', 'suggestedReplies'],
          },
        },
      }));

      const parsed = safeParseGeminiJson(response.text);
      return res.json(parsed);
    } catch (error) {
      return handleApiError(res, error, 'No se pudo conectar con el tutor IA.');
    }
  });

  // 4. Multi-voice / multi-accent TTS via Gemini 3.8 Flash Lite TTS
  app.post('/api/coach/tts', async (req: Request, res: Response) => {
    try {
      const { text, rate, voiceName, accentStyle } = req.body as {
        text?: string;
        rate?: 'normal' | 'slow';
        voiceName?: string;
        accentStyle?: string;
      };
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Falta el texto para reproducir.' });
      }

      const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
      const chosenVoice =
        voiceName && allowedVoices.includes(voiceName) ? voiceName : 'Kore';

      const cleanText = text.slice(0, 700).trim();
      let promptText = cleanText;
      if (rate === 'slow') {
        promptText = `Speak slowly and clearly: ${cleanText}`;
      } else if (accentStyle === 'us_fast') {
        promptText = `Speak briskly and professionally at normal US meeting pace: ${cleanText}`;
      } else if (accentStyle === 'british_intl') {
        promptText = `Speak clearly in a professional international technical tone: ${cleanText}`;
      }

      const ai = getGeminiClient('v1beta');
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: promptText }],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(502).json({ error: 'No se generó audio.' });
      }

      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      return handleApiError(res, error, 'No se pudo generar la voz.');
    }
  });

  // 5. Diagnostic CEFR Technical Explanation Evaluator
  app.post('/api/assessment/evaluate', async (req: Request, res: Response) => {
    try {
      const { promptEn, answerText, objectiveScorePct } = req.body as {
        promptEn?: string;
        answerText?: string;
        objectiveScorePct?: number;
      };

      if (!answerText || typeof answerText !== 'string') {
        return res.status(400).json({ error: 'Escribe o dicta tu explicación técnica.' });
      }

      const response = await generateTextWithFallback((model, isFallback) => ({
        model,
        contents: `Diagnostic prompt: "${promptEn ?? 'Explain a manufacturing bottleneck or quality defect in your HVAC process.'}"
Objective quiz score: ${objectiveScorePct ?? 60}%
Engineer's response: "${answerText}"

Assess the engineer's technical explanation ability, grammar accuracy, and CEFR level (A1, A2, B1, B2, C1, or C2).`,
        config: {
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          systemInstruction:
            'You are a CEFR and Technical Business English assessor specializing in HVAC manufacturing engineering. Give honest, constructive calibration in Spanish.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cefrLevel: {
                type: Type.STRING,
                description: 'One of A1, A2, B1, B2, C1, C2.',
              },
              technicalExplanationScore: { type: Type.INTEGER },
              grammarScore: { type: Type.INTEGER },
              vocabularyScore: { type: Type.INTEGER },
              feedbackEs: { type: Type.STRING },
              improvedSampleEn: { type: Type.STRING },
              recommendedFocusEs: { type: Type.STRING },
            },
            required: [
              'cefrLevel',
              'technicalExplanationScore',
              'grammarScore',
              'vocabularyScore',
              'feedbackEs',
              'improvedSampleEn',
              'recommendedFocusEs',
            ],
          },
        },
      }));

      const parsed = safeParseGeminiJson(response.text);
      return res.json(parsed);
    } catch (error) {
      return handleApiError(res, error, 'No se pudo evaluar el diagnóstico.');
    }
  });

  // 6. Professional HVAC Email Generator
  app.post('/api/tools/email', async (req: Request, res: Response) => {
    try {
      const { purpose, recipient, tone, details } = req.body as {
        purpose?: string;
        recipient?: string;
        tone?: string;
        details?: string;
      };

      if (!details || typeof details !== 'string') {
        return res.status(400).json({ error: 'Describe los puntos clave del correo.' });
      }

      const response = await generateTextWithFallback((model, isFallback) => ({
        model,
        contents: `Purpose: ${purpose ?? 'Engineering update'}
Recipient: ${recipient ?? 'US Plant Manager'}
Tone: ${tone ?? 'Professional and concise'}
Key points from the process engineer: "${details}"

Draft a crisp, real-world US corporate HVAC manufacturing email without inventing technical specs not provided.`,
        config: {
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              bodyEn: { type: Type.STRING },
              bodyEs: { type: Type.STRING },
              keyPhrases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['subject', 'bodyEn', 'bodyEs', 'keyPhrases'],
          },
        },
      }));

      const parsed = safeParseGeminiJson(response.text);
      return res.json(parsed);
    } catch (error) {
      return handleApiError(res, error, 'No se pudo generar el correo profesional.');
    }
  });

  // 7. Technical ES -> EN Register Translator (Everyday / Technical / Executive)
  app.post('/api/tools/translate', async (req: Request, res: Response) => {
    try {
      const { textEs } = req.body as { textEs?: string };
      if (!textEs || typeof textEs !== 'string') {
        return res.status(400).json({ error: 'Escribe una frase en español para traducir.' });
      }

      const response = await generateTextWithFallback((model, isFallback) => ({
        model,
        contents: `Translate this Spanish HVAC manufacturing / process engineering phrase into 3 distinct English registers:
"${textEs}"`,
        config: {
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              everydayEn: {
                type: Type.STRING,
                description: 'Natural everyday shop-floor English.',
              },
              technicalEn: {
                type: Type.STRING,
                description: 'Precise HVAC / Process Engineering English.',
              },
              executiveEn: {
                type: Type.STRING,
                description: 'Polished English for US management meetings or customer calls.',
              },
              noteEs: {
                type: Type.STRING,
                description: 'Brief usage tip in Spanish comparing the registers.',
              },
            },
            required: ['everydayEn', 'technicalEn', 'executiveEn', 'noteEs'],
          },
        },
      }));

      const parsed = safeParseGeminiJson(response.text);
      return res.json(parsed);
    } catch (error) {
      return handleApiError(res, error, 'No se pudo traducir la frase técnica.');
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HVAC English Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
