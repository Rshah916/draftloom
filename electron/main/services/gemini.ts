import { z } from 'zod';
import { getSecretPlaintextForMainOnly } from '../db/repositories/secrets';
import type { SqliteDatabase } from '../db/connection';

/**
 * Validated JSON shape returned by Gemini for Text-to-Screen and Photo/Sketch-to-Design.
 */
export const AiLayerSchema = z.object({
  type: z.enum(['frame', 'rect', 'ellipse', 'text']),
  name: z.string().min(1).max(80),
  x: z.number(),
  y: z.number(),
  width: z.number().min(4).max(2400),
  height: z.number().min(4).max(3000),
  fill: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#FFFFFF'),
  cornerRadius: z.number().min(0).max(200).optional(),
  text: z.string().optional(),
  fontSize: z.number().min(8).max(96).optional(),
  fontWeight: z.number().min(400).max(800).optional()
});

export const AiDesignResponseSchema = z.object({
  frameName: z.string().min(1).default('AI Screen'),
  width: z.number().min(200).max(1920).default(390),
  height: z.number().min(200).max(2400).default(844),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#FFFFFF'),
  layers: z.array(AiLayerSchema).max(60)
});

export type AiDesignResponse = z.infer<typeof AiDesignResponseSchema>;

export const GEMINI_FREE_MODEL = 'gemini-2.5-flash';

export interface GeminiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  rateLimited?: boolean;
  isAiAssumption?: boolean;
}

/**
 * Free-tier BYOK Gemini HTTPS client running strictly inside the Electron main process.
 * - Never auto-invoked; only called when the user clicks an AI action.
 * - Never switches to paid usage on quota/rate errors (HTTP 429 / RESOURCE_EXHAUSTED).
 */
export async function callGeminiFreeTier(
  db: SqliteDatabase,
  prompt: string,
  options?: { imageBase64?: string; imageMimeType?: string; expectJson?: boolean }
): Promise<GeminiResult<string>> {
  const apiKey = getSecretPlaintextForMainOnly(db, 'gemini_api_key');
  if (!apiKey) {
    return {
      ok: false,
      error: 'No Gemini API key configured. Add your own free-tier key in Settings → Gemini API Key.'
    };
  }

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (options?.imageBase64 && options?.imageMimeType) {
    parts.push({
      inline_data: {
        mime_type: options.imageMimeType,
        data: options.imageBase64
      }
    });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_FREE_MODEL}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: options?.expectJson
          ? { response_mime_type: 'application/json', temperature: 0.4 }
          : { temperature: 0.5 }
      })
    });

    if (res.status === 429) {
      return {
        ok: false,
        rateLimited: true,
        error:
          'Free-tier Gemini quota/rate limit reached (HTTP 429). Draftloom never switches to paid usage — wait and retry, or continue designing offline.'
      };
    }

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      if (/RESOURCE_EXHAUSTED|quota/i.test(bodyText)) {
        return {
          ok: false,
          rateLimited: true,
          error:
            'Free-tier Gemini quota exhausted. Draftloom never switches to paid usage — continue working offline.'
        };
      }
      return { ok: false, error: `Gemini request failed (HTTP ${res.status}). Check your key and internet connection.` };
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { ok: false, error: 'Gemini returned an empty response.' };
    return { ok: true, data: text, isAiAssumption: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach Gemini (offline or network blocked). All core Draftloom features still work offline.'
    };
  }
}
