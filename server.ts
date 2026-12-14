import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel} from '@google/genai';
import {
  estimateWavDurationSeconds,
  prepareTtsText,
  validateGeneratePayload,
} from './src/utils/voiceover.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS speechMetadata and speechConfig support
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function extractApiError(err: unknown): {status: number; message: string} {
  if (err && typeof err === 'object') {
    const anyErr = err as {status?: number; message?: string};
    const msg = anyErr.message || 'Audio synthesis failed.';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || anyErr.status === 403) {
      return {
        status: 403,
        message: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
      };
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || anyErr.status === 429) {
      return {
        status: 429,
        message: 'Rate limit reached on the Gemini API. Please wait a moment and try again.',
      };
    }
    if (typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600) {
      return {status: anyErr.status, message: msg};
    }
    return {status: 500, message: msg};
  }
  return {status: 500, message: 'Unexpected server error while generating voiceover.'};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.post('/api/tts/generate', async (req, res) => {
    const validation = validateGeneratePayload(req.body ?? {});
    if (!validation.valid || !validation.normalized) {
      res.status(400).json({error: validation.error || 'Invalid request payload.'});
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const {text, voiceName, style, mode} = validation.normalized;
    const isExpressive = mode === 'expressive';
    const model = isExpressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
    const preparedText = prepareTtsText(text, isExpressive);

    try {
      const response = await ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: preparedText,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find((part) => part.inlineData?.data);
      const base64Audio = audioPart?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: 'The speech model did not return audio data. Try adjusting the script or delivery style.',
        });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      const durationSeconds = estimateWavDurationSeconds(wavBuffer.byteLength);

      res.json({
        audioBase64: base64Audio,
        mimeType: audioPart?.inlineData?.mimeType || 'audio/wav',
        durationSeconds,
        byteLength: wavBuffer.byteLength,
        modelUsed: model,
        voiceName,
      });
    } catch (err) {
      console.error('TTS generation error:', err);
      const {status, message} = extractApiError(err);
      res.status(status).json({error: message});
    }
  });

  app.post('/api/tts/polish-script', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : 'pacing';

    if (!rawText) {
      res.status(400).json({error: 'Script cannot be empty.'});
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    try {
      const instruction =
        goal === 'punchy'
          ? 'You are a Roman Urdu commercial voiceover director. Tighten pauses and punctuation (commas, ellipses, exclamation marks) so a male voiceover artist delivers this ad script with crisp hook energy and clear emphasis on English marketing terms, WITHOUT translating away from Roman Urdu or changing the core message or "STORE" CTA. Return only the refined script text.'
          : 'You are a Roman Urdu commercial voiceover director. Refine line breaks and punctuation (commas, periods, natural pauses) for smooth, natural male voiceover pronunciation of Roman Urdu and English business words. Keep the exact meaning, brand name, and "STORE" CTA intact. Return only the refined script text.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: rawText,
        config: {
          systemInstruction: instruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const polishedText = response.text?.trim();
      if (!polishedText) {
        res.status(502).json({error: 'Unable to refine script right now.'});
        return;
      }

      res.json({polishedText});
    } catch (err) {
      console.error('Script polish error:', err);
      const {status, message} = extractApiError(err);
      res.status(status).json({error: message});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sada Voice Studio running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
