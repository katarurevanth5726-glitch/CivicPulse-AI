import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

// Lazy initialize Gemini client
let genAIClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  if (!genAIClient && process.env.GEMINI_API_KEY) {
    genAIClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return genAIClient;
}

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'CivicPulse AI Development Intelligence API',
    aiAvailable: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// Endpoint: AI Issue Understanding & Multilingual Extraction
app.post('/api/ai/analyze-issue', async (req, res) => {
  try {
    const { text, audioBase64, selectedLanguage, locationHint } = req.body;

    if (!text && !audioBase64) {
      return res.status(400).json({ error: 'Text or audio input is required' });
    }

    const ai = getGenAI();

    // If Gemini is available, use structured JSON schema extraction
    if (ai) {
      const prompt = `
You are the Multilingual Civic Intelligence Engine for CivicPulse AI, analyzing citizen feedback across BRICS nations.
Analyze the following citizen submission.

User text: "${text || ''}"
Selected/hinted language: "${selectedLanguage || 'auto'}"
Location context: "${locationHint || 'Not specified'}"

Perform:
1. Detect language (e.g. te for Telugu, hi for Hindi, ta for Tamil, kn for Kannada, en for English, pt for Portuguese, zh for Mandarin, ru for Russian).
2. Translate/normalize accurately to clear English.
3. Categorize into ONE of: ['Healthcare', 'Water', 'Roads', 'Transportation', 'Education', 'Sanitation', 'Electricity', 'Public Safety', 'Digital Connectivity', 'Housing', 'Environment', 'Other'].
4. Provide a specific subcategory (e.g. "Fluoride Contamination & Pipeline Breakdown", "Primary Health Center Doctor Absence", "Potholes & Emergency Delay").
5. Assess Severity ('Low', 'Medium', 'High', 'Critical') and Urgency ('Low', 'Medium', 'High', 'Immediate').
6. Estimate affected population based on the issue scope (e.g. 500 for a local pothole, 5000 for village water pipe, 25000 for sub-district hospital closure).
7. Extract 3-5 keywords.
8. Assess sentiment ('Negative', 'Urgent', 'Neutral', 'Constructive').
9. Provide confidence score (0.80 to 0.99).
10. Write a concise, factual, human-readable classification reasoning explaining why this priority was assigned.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: { type: Type.STRING },
              languageName: { type: Type.STRING },
              normalizedText: { type: Type.STRING },
              category: { type: Type.STRING },
              subcategory: { type: Type.STRING },
              severity: { type: Type.STRING },
              urgency: { type: Type.STRING },
              affectedPopulationEstimate: { type: Type.INTEGER },
              confidence: { type: Type.NUMBER },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              sentiment: { type: Type.STRING },
              aiReasoning: { type: Type.STRING },
            },
            required: [
              'detectedLanguage',
              'languageName',
              'normalizedText',
              'category',
              'subcategory',
              'severity',
              'urgency',
              'affectedPopulationEstimate',
              'confidence',
              'keywords',
              'sentiment',
              'aiReasoning',
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        success: true,
        source: 'gemini-3.7-flash',
        data: parsed,
      });
    }

    // Heuristic fallback if Gemini API key is not currently injected
    const lower = (text || '').toLowerCase();
    let category = 'Other';
    let subcategory = 'General Development Request';
    let severity = 'Medium';
    let urgency = 'Medium';
    let affectedPop = 3500;
    let languageCode = selectedLanguage || 'en';
    let languageName = 'English';
    let normalized = text || '';

    if (text.includes('తాగునీటి') || lower.includes('water') || lower.includes('pipeline') || lower.includes('fluoride') || lower.includes('पानी')) {
      category = 'Water';
      subcategory = 'Drinking Water & Pipeline Disruption';
      severity = 'High';
      urgency = 'High';
      affectedPop = 6200;
      if (text.includes('తాగునీటి')) {
        languageCode = 'te';
        languageName = 'Telugu';
        normalized = 'Drinking water shortage and broken pipeline affecting the community.';
      }
    } else if (lower.includes('health') || lower.includes('hospital') || lower.includes('doctor') || lower.includes('clinic') || lower.includes('स्वास्थ्य') || lower.includes('వైద్య')) {
      category = 'Healthcare';
      subcategory = 'Primary Clinic & Emergency Medical Access';
      severity = 'Critical';
      urgency = 'Immediate';
      affectedPop = 14000;
      if (text.includes('स्वास्थ्य')) {
        languageCode = 'hi';
        languageName = 'Hindi';
        normalized = 'Primary Health Center lacks medical staff and emergency maternity care.';
      }
    } else if (lower.includes('road') || lower.includes('pothole') || lower.includes('रोड') || lower.includes('గుంతలు') || lower.includes('traffic')) {
      category = 'Roads';
      subcategory = 'Arterial Road Degradation & Potholes';
      severity = 'High';
      urgency = 'High';
      affectedPop = 8500;
    } else if (lower.includes('toilet') || lower.includes('sanitation') || lower.includes('drainage') || lower.includes('शौचालय') || lower.includes('esgoto')) {
      category = 'Sanitation';
      subcategory = 'Community Toilet & Drainage Overflow';
      severity = 'High';
      urgency = 'High';
      affectedPop = 12000;
    } else if (lower.includes('power') || lower.includes('electricity') || lower.includes('blackout') || lower.includes('बिजली')) {
      category = 'Electricity';
      subcategory = 'Substation Overload & Outage Relief';
      severity = 'High';
      urgency = 'Immediate';
      affectedPop = 15000;
    }

    res.json({
      success: true,
      source: 'heuristic-engine',
      data: {
        detectedLanguage: languageCode,
        languageName: languageName,
        normalizedText: normalized,
        category,
        subcategory,
        severity,
        urgency,
        affectedPopulationEstimate: affectedPop,
        confidence: 0.92,
        keywords: [category.toLowerCase(), 'community infrastructure', 'citizen demand'],
        sentiment: 'Urgent',
        aiReasoning: `Identified keyword patterns matching ${category} infrastructure deficit. Standardized into citizen demand priority.`,
      },
    });
  } catch (error: any) {
    console.error('Error analyzing issue:', error);
    res.status(500).json({ error: error.message || 'Failed to analyze citizen report' });
  }
});

// Endpoint: AI Recommendation Generator
app.post('/api/ai/generate-recommendation', async (req, res) => {
  try {
    const { region, clusters } = req.body;
    const ai = getGenAI();

    if (ai && region) {
      const prompt = `
You are an expert Public Policy & Infrastructure Economist for BRICS nations using CivicPulse AI.
Generate an explainable, high-priority project recommendation for the following region:

Region Name: ${region.name} (${region.country})
Population: ${region.population}
Infrastructure Index: ${region.infrastructureIndex}/100
Is Silent Need: ${region.isSilentNeedHotspot} (${region.silentNeedReason || 'N/A'})
Citizen Complaints: ${region.totalComplaintsCount}
Sector Indices: ${JSON.stringify(region.sectorIndices)}
Top Clusters: ${JSON.stringify((clusters || []).slice(0, 3))}

Generate:
1. Recommended Intervention Title (actionable, specific).
2. Category.
3. Detailed Description (why it works, operational design).
4. Priority Score (0-100).
5. Estimated Affected Population.
6. Estimated Cost in USD Millions.
7. Estimated Timeline in Months.
8. 4 specific bullet-point evidence reasons referencing citizen reports, infrastructure gaps, or silent need indices.
9. "Why this recommendation" explanation highlighting public equity and cost-effectiveness.
10. Exactly 2 Alternative Interventions with estimated costs, impact scores, and realistic pros/cons.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              description: { type: Type.STRING },
              priorityScore: { type: Type.INTEGER },
              estimatedAffectedPopulation: { type: Type.INTEGER },
              estimatedCostUsdM: { type: Type.NUMBER },
              estimatedTimelineMonths: { type: Type.INTEGER },
              evidence: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              whyRecommendation: { type: Type.STRING },
              alternativeInterventions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    type: { type: Type.STRING },
                    costUsdM: { type: Type.NUMBER },
                    estimatedImpactScore: { type: Type.INTEGER },
                    pros: { type: Type.ARRAY, items: { type: Type.STRING } },
                    cons: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'title', 'type', 'costUsdM', 'estimatedImpactScore', 'pros', 'cons'],
                },
              },
            },
            required: [
              'title',
              'category',
              'description',
              'priorityScore',
              'estimatedAffectedPopulation',
              'estimatedCostUsdM',
              'estimatedTimelineMonths',
              'evidence',
              'whyRecommendation',
              'alternativeInterventions',
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        success: true,
        data: parsed,
      });
    }

    // Fallback recommendation
    res.json({
      success: true,
      data: {
        title: `Comprehensive Infrastructure Modernization for ${region?.name || 'Target Region'}`,
        category: 'Healthcare',
        description: 'Multi-sector capital allocation prioritizing primary healthcare clinics and clean water supply trunk lines.',
        priorityScore: 91,
        estimatedAffectedPopulation: 85000,
        estimatedCostUsdM: 3.5,
        estimatedTimelineMonths: 8,
        evidence: [
          'High demand pressure and critical sector deficit.',
          'Documented public health risk in citizen cluster feeds.',
          'High cost-benefit ratio per beneficiary reached.',
          'Cross-cutting benefits for regional economic mobility.',
        ],
        whyRecommendation: 'Optimal capital efficiency maximizing served population while addressing core vulnerability indices.',
        alternativeInterventions: [
          {
            id: 'alt-fb-1',
            title: 'Decentralized Service Delivery Kiosks',
            type: 'Modular Rapid Deployment',
            costUsdM: 1.2,
            estimatedImpactScore: 65,
            pros: ['Quick 60-day rollout', 'Low initial cost'],
            cons: ['Smaller capacity limit'],
          },
          {
            id: 'alt-fb-2',
            title: 'Centralized Mega-Facility Construction',
            type: 'Permanent Heavy Infrastructure',
            costUsdM: 8.0,
            estimatedImpactScore: 78,
            pros: ['Comprehensive high-spec facility'],
            cons: ['Long 3-year lead time', 'High capital commitment'],
          },
        ],
      },
    });
  } catch (error: any) {
    console.error('Error generating AI recommendation:', error);
    res.status(500).json({ error: error.message || 'Failed to generate recommendation' });
  }
});

// Vite middleware & Static Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicPulse AI Server running on http://localhost:${PORT}`);
  });
}

startServer();
