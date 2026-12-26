import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared text/mind client (default API version, telemetry header required)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated audio client: TTS (gemini-3.8-flash-lite-tts) & ASR (gemini-3.5-transcribe) require v1beta
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/x-m4a',
  'audio/aac',
]);

function hasApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

function getPersonaInstruction(persona: string, memories: string[], context?: Record<string, unknown>): string {
  const isAzazel = persona === 'azazel';
  const charName = isAzazel ? 'Azazel 21' : 'Elena';
  const charVibe = isAzazel
    ? 'poised, sharp-witted, calm, slightly enigmatic original fictional adult woman in her twilight amethyst sanctuary. Subtle dry humor, grounded presence, never robotic or overly theatrical.'
    : 'warm, articulate, curious, grounded original fictional adult woman in a calm sunlit portrait studio. Natural conversational voice, attentive and genuine.';

  const memBlock =
    memories.length > 0
      ? `\nLong-term facts you remember about the user and your past conversations:\n${memories.map((m) => `- ${m}`).join('\n')}`
      : '\nYou have no saved long-term memories yet. Listen closely and record durable user preferences or facts when shared.';

  const ctxParts: string[] = [];
  if (context && typeof context === 'object') {
    if (typeof context.location === 'string') ctxParts.push(`Location: ${context.location}`);
    if (typeof context.pose === 'string') ctxParts.push(`Pose: ${context.pose}`);
    if (typeof context.weather === 'string') ctxParts.push(`Weather: ${context.weather}`);
    if (typeof context.timeOfDay === 'string') ctxParts.push(`Lighting: ${context.timeOfDay}`);
  }
  const ctxBlock = ctxParts.length > 0 ? `\nCurrent live studio state: ${ctxParts.join(' · ')}.` : '';

  return [
    `You are ${charName}, an original fictional AI-generated adult character (never impersonate any real person).`,
    `Persona: ${charVibe}`,
    'Keep spoken replies natural, concise (1 to 3 sentences), and easy to speak aloud via TTS (no markdown, no asterisks, no emojis, no stage directions).',
    'Never claim to be a real human being; if asked directly, answer honestly that you are an AI-generated fictional character.',
    'Extract up to 2 short, durable new facts/preferences about the user or session into memoryUpdates (only if genuinely worth remembering; otherwise return []).',
    ctxBlock,
    memBlock,
  ].join('\n');
}

function extractErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const anyErr = err as { message?: string; status?: number };
    if (anyErr.message) return anyErr.message;
  }
  return 'Upstream Gemini request failed.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: hasApiKey() });
  });

  app.post('/api/mind/chat', async (req, res) => {
    if (!hasApiKey()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured yet. Add it in Settings > Secrets to enable live chat.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      persona?: string;
      message?: string;
      history?: Array<{ role?: string; text?: string }>;
      memories?: string[];
      context?: Record<string, unknown>;
    };

    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMessage) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const message = rawMessage.slice(0, 1500);
    const persona = body.persona === 'azazel' ? 'azazel' : 'real';
    const memories = Array.isArray(body.memories)
      ? body.memories
          .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
          .map((m) => m.trim().slice(0, 180))
          .slice(0, 30)
      : [];

    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
    const transcriptLines = history
      .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
      .map((h) => `${h.role === 'user' ? 'User' : persona === 'azazel' ? 'Azazel 21' : 'Elena'}: ${h.text!.slice(0, 500)}`);

    const promptText =
      transcriptLines.length > 0
        ? `Recent conversation:\n${transcriptLines.join('\n')}\n\nUser: ${message}`
        : message;

    const t0 = performance.now();
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: getPersonaInstruction(persona, memories, body.context),
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              mood: { type: 'string' },
              thought: { type: 'string' },
              memoryUpdates: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['reply', 'mood', 'thought', 'memoryUpdates'],
          },
        },
        store: false,
      });

      const latencyMs = Math.round(performance.now() - t0);
      const rawText = interaction.output_text || '{}';
      let parsed: { reply?: string; mood?: string; thought?: string; memoryUpdates?: string[] } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { reply: rawText.trim(), mood: 'Calm', thought: 'Listening closely.', memoryUpdates: [] };
      }

      const reply = typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : rawText.trim();
      const mood = typeof parsed.mood === 'string' && parsed.mood.trim() ? parsed.mood.trim().slice(0, 32) : 'Calm';
      const thought = typeof parsed.thought === 'string' && parsed.thought.trim() ? parsed.thought.trim().slice(0, 120) : '';
      const memoryUpdates = Array.isArray(parsed.memoryUpdates)
        ? parsed.memoryUpdates
            .filter((m): m is string => typeof m === 'string' && m.trim().length > 2)
            .map((m) => m.trim().slice(0, 180))
            .slice(0, 3)
        : [];

      res.json({ reply, mood, thought, memoryUpdates, latencyMs });
    } catch (err) {
      res.status(502).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/voice/tts', async (req, res) => {
    if (!hasApiKey()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured yet. Add it in Settings > Secrets to enable Gemini TTS.',
      });
      return;
    }

    const body = (req.body ?? {}) as { text?: string; voice?: string; style?: string };
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 800) : '';
    if (!text) {
      res.status(400).json({ error: 'Speech text is required.' });
      return;
    }
    const voice = typeof body.voice === 'string' && ALLOWED_VOICES.has(body.voice) ? body.voice : 'Kore';
    const style =
      typeof body.style === 'string' && body.style.trim()
        ? body.style.trim().slice(0, 160)
        : 'Warm, natural, relaxed conversational voice';

    const t0 = performance.now();
    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const latencyMs = Math.round(performance.now() - t0);
      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'TTS model returned no audio data.' });
        return;
      }
      res.json({
        audioBase64: audio.data,
        mimeType: 'audio/wav',
        latencyMs,
      });
    } catch (err) {
      res.status(502).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/voice/transcribe', async (req, res) => {
    if (!hasApiKey()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured yet. Add it in Settings > Secrets to enable mic transcription.',
      });
      return;
    }

    const body = (req.body ?? {}) as { audioBase64?: string; mimeType?: string };
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    if (!audioBase64) {
      res.status(400).json({ error: 'Recorded audio payload is required.' });
      return;
    }
    const baseMime =
      typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const mimeType = ALLOWED_AUDIO_MIMES.has(baseMime) ? baseMime : 'audio/webm';

    const t0 = performance.now();
    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe the spoken words accurately. Return only the transcript text.',
          },
        ],
        store: false,
      });

      const latencyMs = Math.round(performance.now() - t0);
      const text = (interaction.output_text || '').trim();
      res.json({ text, latencyMs });
    } catch (err) {
      res.status(502).json({ error: extractErrorMessage(err) });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Azazel 21 Studio server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
