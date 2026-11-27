import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      const code = parsed.error.code ?? 500;
      if (code === 403 || code === 400) {
        return {
          status: code,
          message: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
        };
      }
      return {
        status: code >= 400 && code < 600 ? code : 500,
        message: parsed.error.message,
      };
    }
  } catch {
    // Plain error string
  }
  return { status: 500, message: raw };
}

function isTransientUnavailable(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('503') ||
    text.includes('UNAVAILABLE') ||
    text.includes('high demand') ||
    text.includes('TIMED_OUT')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('TIMED_OUT')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>
): Promise<{ text: string; model: string }> {
  const attempts: { model: string; delayMs: number; useThinking: boolean; timeoutMs: number }[] = [
    { model: PRIMARY_MODEL, delayMs: 0, useThinking: false, timeoutMs: 12000 },
    { model: FALLBACK_MODEL, delayMs: 250, useThinking: true, timeoutMs: 12000 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      const finalConfig = { ...config };
      if (attempt.useThinking) {
        finalConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      const response = await withTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents,
          config: finalConfig,
        }),
        attempt.timeoutMs
      );
      const text = (response.text ?? '').trim();
      if (text) {
        return { text, model: attempt.model };
      }
      lastError = new Error('Gemini returned an empty response.');
    } catch (err) {
      lastError = err;
      if (!isTransientUnavailable(err)) {
        throw err;
      }
    }
  }
  throw new Error('The AI Smog Coach is temporarily busy due to high model demand. Please try again in a moment.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Live current & 24h PM2.5 + PM10 proxy using Open-Meteo Air Quality API (India-only)
  app.get('/api/air-quality', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 6.0 || lat > 37.5 || lon < 68.0 || lon > 97.5) {
      res.status(400).json({ error: 'Only locations within India are supported.' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=pm2_5,pm10&hourly=pm2_5,pm10&forecast_days=1&timezone=Asia%2FKolkata`;
      const upstream = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: `Air quality feed unavailable (${upstream.status}).` });
        return;
      }

      const data = (await upstream.json()) as {
        current?: { time?: string; pm2_5?: number | null; pm10?: number | null };
        hourly?: { pm2_5?: Array<number | null>; pm10?: Array<number | null>; time?: string[] };
        timezone?: string;
      };

      const rawPm25 = data.hourly?.pm2_5 ?? [];
      const rawPm10 = data.hourly?.pm10 ?? [];
      if (rawPm25.length < 24) {
        res.status(502).json({ error: 'Incomplete hourly PM2.5/PM10 forecast received.' });
        return;
      }

      const hourlyPm25 = rawPm25.slice(0, 24).map((val) =>
        typeof val === 'number' && Number.isFinite(val) ? Math.round(val * 10) / 10 : 35
      );
      const hourlyPm10 = rawPm10.slice(0, 24).map((val, idx) =>
        typeof val === 'number' && Number.isFinite(val)
          ? Math.round(val * 10) / 10
          : Math.round(hourlyPm25[idx] * 1.5 * 10) / 10
      );

      const currentPm25 =
        typeof data.current?.pm2_5 === 'number' && Number.isFinite(data.current.pm2_5)
          ? Math.round(data.current.pm2_5 * 10) / 10
          : hourlyPm25[new Date().getHours()] ?? hourlyPm25[0];
      const currentPm10 =
        typeof data.current?.pm10 === 'number' && Number.isFinite(data.current.pm10)
          ? Math.round(data.current.pm10 * 10) / 10
          : hourlyPm10[new Date().getHours()] ?? hourlyPm10[0];

      res.json({
        source: 'open-meteo',
        timezone: data.timezone ?? 'Asia/Kolkata',
        currentTime: data.current?.time ?? new Date().toISOString(),
        currentPm25,
        currentPm10,
        hourlyPm25,
        hourlyPm10,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach live air quality service.';
      res.status(502).json({ error: message });
    }
  });

  // Search any Indian city/town strictly within India (countryCode=IN)
  app.get('/api/india-cities', async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    if (q.length < 2) {
      res.json({ cities: [] });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json&countryCode=IN`;
      const upstream = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: 'Indian city lookup temporarily unavailable.' });
        return;
      }

      const data = (await upstream.json()) as {
        results?: Array<{
          id: number;
          name: string;
          admin1?: string;
          country_code?: string;
          latitude: number;
          longitude: number;
        }>;
      };

      const seen = new Set<string>();
      const cities = (data.results ?? [])
        .filter(
          (r) =>
            r.country_code === 'IN' &&
            r.latitude >= 6.0 &&
            r.latitude <= 37.5 &&
            r.longitude >= 68.0 &&
            r.longitude <= 97.5
        )
        .filter((r) => {
          const key = `${r.name.toLowerCase()}-${(r.admin1 ?? '').toLowerCase()}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 6)
        .map((r) => ({
          id: `in-${r.id}`,
          name: r.name,
          region: r.admin1 || 'India',
          lat: r.latitude,
          lon: r.longitude,
        }));

      res.json({ cities });
    } catch {
      res.status(502).json({ error: 'Unable to search Indian cities right now.' });
    }
  });

  // Structured Family Winter Smog Action Brief via Gemini
  app.post('/api/assistant/brief', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to generate AI coaching briefs.',
      });
      return;
    }

    const {
      cityName,
      region,
      smogMode,
      currentPm25,
      currentPm10,
      peakPm25,
      peakPm10,
      cleanWindowHour,
      cleanWindowPm25,
      familySummaries,
      selectedMemberName,
    } = req.body ?? {};

    if (!cityName || !Array.isArray(familySummaries)) {
      res.status(400).json({ error: 'City and household budget summary are required.' });
      return;
    }

    try {
      const prompt = [
        `Generate a concrete, practical winter smog action brief for an Indian family living in ${cityName}, ${region ?? 'India'}.`,
        `Current air scenario: ${smogMode ?? 'Live PM2.5 & PM10 Forecast'} — Now: PM2.5 ${currentPm25 ?? peakPm25} µg/m³, PM10 ${currentPm10 ?? peakPm10 ?? 'N/A'} µg/m³; 24h Peak: PM2.5 ${peakPm25} µg/m³, PM10 ${peakPm10 ?? 'N/A'} µg/m³; cleanest afternoon window around ${cleanWindowHour}:00 at ${cleanWindowPm25} µg/m³ PM2.5.`,
        `Primary focus member right now: ${selectedMemberName ?? 'Whole Household'}.`,
        `Household PM2.5 Exposure Budget Snapshot:`,
        JSON.stringify(familySummaries, null, 2),
        `Requirements:`,
        `- Tailor strictly for Indian households (costs in ₹ INR, Indian home practices like wet pocha, balcony door sealing, LPG tadka/chimney/induction, metro/auto/two-wheeler commutes, and school/RWA coordination).`,
        `- Explain impacts using each family member's actual PM2.5 exposure budget percentages AND note coarse dust (PM10) vs fine smoke (PM2.5) where relevant.`,
        `- Provide 3 tailored routine swaps, 2 budget-friendly indoor air quality hacks, and 2 sustainable low-emission household/community alternatives.`,
      ].join('\n');

      const { text, model } = await generateWithRetry(ai, prompt, {
        systemInstruction:
          'You are Aeroo, an environmental health and urban air-quality advisor built for Indian families navigating urban air pollution and winter smog. Be crisp, empathetic, scientifically accurate, and concrete. Reference exact member names, hours, PM2.5/PM10 readings, ₹ INR estimates, and exposure budget savings. Keep each field brief and practical (1-2 sentences max).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description: 'One-sentence direct takeaway citing the highest-leverage family exposure savings today.',
            },
            routineSwaps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  memberName: { type: Type.STRING },
                  action: { type: Type.STRING },
                  budgetImpact: { type: Type.STRING },
                  whyItWorks: { type: Type.STRING },
                },
                required: ['memberName', 'action', 'budgetImpact', 'whyItWorks'],
              },
            },
            indoorHacks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  estimatedCost: { type: Type.STRING },
                  directImpact: { type: Type.STRING },
                  howToDoIt: { type: Type.STRING },
                },
                required: ['title', 'estimatedCost', 'directImpact', 'howToDoIt'],
              },
            },
            sustainableAlternatives: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  emissionsImpact: { type: Type.STRING },
                  personalBenefit: { type: Type.STRING },
                },
                required: ['title', 'emissionsImpact', 'personalBenefit'],
              },
            },
          },
          required: ['headline', 'routineSwaps', 'indoorHacks', 'sustainableAlternatives'],
        },
      });

      const parsed = JSON.parse(text);
      res.json({ brief: parsed, model });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Conversational GenAI Smog Coach grounded in family exposure budget
  app.post('/api/assistant/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to chat with the Smog Coach.',
      });
      return;
    }

    const { message, history, context } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a question for the Smog Coach.' });
      return;
    }

    try {
      const transcript = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Family' : 'Coach'}: ${m.text ?? ''}`)
            .join('\n')
        : '';

      const prompt = [
        `Household & Air Quality Context:`,
        JSON.stringify(context ?? {}, null, 2),
        transcript ? `\nRecent conversation:\n${transcript}` : '',
        `\nFamily question: ${message.trim()}`,
      ].join('\n');

      const { text, model } = await generateWithRetry(ai, prompt, {
        systemInstruction:
          'You are Aeroo Smog Coach, a practical GenAI assistant built for Indian families navigating urban air pollution and winter smog using personal PM2.5 exposure budgets and live PM2.5/PM10 data. Answer concisely in 2-3 short paragraphs or crisp bullet points with ₹ INR estimates and Indian household/commute context. Do not use markdown code blocks or raw JSON.',
      });

      res.json({ reply: text, model });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Community Advisory / Neighborhood Notice Generator via Gemini
  app.post('/api/assistant/community-notice', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to draft a community notice.',
      });
      return;
    }

    const { cityName, audience, familiesCount, impactSummary, cleanWindowLabel } = req.body ?? {};

    try {
      const prompt = [
        `Write a short, warm, high-impact community advisory message (110-160 words) for a ${audience ?? 'school parent group'} in ${cityName ?? 'our city'} during severe winter smog.`,
        `Include these real calculated community numbers: ${familiesCount} families participating, shifting outdoor pickup/errands to the ${cleanWindowLabel} clean window saves ~${impactSummary?.avgChildBudgetSavedPct ?? 18}% of each child's daily PM2.5 exposure budget (${impactSummary?.dailyChildDoseAvoidedMg ?? 1.5} mg less fine particulate inhaled collectively per day), and carpool/clean-fuel choices avoid ~${impactSummary?.weeklyCo2AvoidedKg ?? 400} kg CO₂ weekly.`,
        `Tone: neighborly, practical, ready to paste into WhatsApp or a school bulletin. No hashtags or hype.`,
      ].join('\n');

      const { text, model } = await generateWithRetry(ai, prompt, {
        systemInstruction:
          'You draft clear, calm, action-oriented neighborhood and school air-quality advisories that turn abstract pollution alerts into concrete collective action.',
      });

      res.json({ notice: text, model });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aeroo server running at http://localhost:${PORT}`);
  });
}

startServer();
