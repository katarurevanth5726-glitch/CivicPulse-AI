import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { GoogleGenAI } from '@google/genai';

/**
 * Server-side Gemini AI middleware plugin for Vite
 */
function geminiApiPlugin(): Plugin {
  return {
    name: 'gemini-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/api/ai/analyze-issue' && req.method === 'POST') {
          try {
            let body = '';
            for await (const chunk of req) {
              body += chunk;
            }
            const { text, selectedLanguage, locationHint } = JSON.parse(body || '{}');

            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, message: 'No GEMINI_API_KEY configured; using demo fallback.' }));
              return;
            }

            const ai = new GoogleGenAI({
              apiKey,
              httpOptions: {
                headers: {
                  'User-Agent': 'aistudio-build',
                },
              },
            });

            const prompt = `You are the civic intelligence engine for CivicPulse AI.
Analyze the following citizen infrastructure/development report:
Report Text: "${text}"
Language Code Hint: "${selectedLanguage || 'en'}"
Location Hint: "${locationHint || 'Community Location'}"

Extract and structure the development intelligence in strict JSON format:
{
  "detectedLanguage": "string (language code e.g. te, hi, ta, kn, en, pt)",
  "languageName": "string (e.g. Telugu, Hindi, Tamil, Kannada, English, Portuguese)",
  "normalizedText": "string (translated to clear, standardized English municipal description)",
  "category": "one of: Healthcare | Water | Roads | Transportation | Education | Sanitation | Electricity | Public Safety | Digital Connectivity | Housing | Environment | Other",
  "subcategory": "string (concise domain subcategory)",
  "severity": "one of: Low | Medium | High | Critical",
  "urgency": "one of: Low | Medium | High | Immediate",
  "locationMentioned": "string (extracted locality name)",
  "keywords": ["array", "of", "relevant", "domain", "keywords"],
  "affectedPopulationEstimate": number (reasonable municipal estimate e.g. 5000-25000),
  "confidence": number (float between 0.85 and 0.99),
  "shortSummary": "string (single line summary)",
  "reasoning": "string (explainable plain-English justification for why this category and severity tier were assigned, avoiding black-box assertions)"
}`;

            const result = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: prompt,
              config: {
                responseMimeType: 'application/json',
              },
            });

            const textOutput = result.text;
            const parsed = JSON.parse(textOutput || '{}');

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, data: parsed }));
          } catch (err: any) {
            console.error('Server Gemini generation error:', err?.message || err);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err?.message || 'AI generation failed', isFallback: true }));
          }
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), geminiApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      cors: true,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      cors: true,
      allowedHosts: true as const,
    },
  };
});
