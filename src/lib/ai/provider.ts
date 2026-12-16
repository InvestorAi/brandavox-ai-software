// AI Provider Abstraction Layer
// Location: src/lib/ai/provider.ts

import { GoogleGenerativeAI } from '@google/generative-ai';
import { OpenAI } from 'openai';

export interface ProviderResponse {
  content: string;
  tokensUsed: number;
}

export interface AIProvider {
  generate(systemPrompt: string, userPrompt: string): Promise<ProviderResponse>;
}

// 1. GEMINI PROVIDER IMPLEMENTATION (gemini-2.0-flash)
export class GeminiProvider implements AIProvider {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<ProviderResponse> {
    try {
      // Create client using the official Google Gen AI SDK
      const ai = new GoogleGenerativeAI(this.apiKey);
      const model = ai.getGenerativeModel({ model: 'gemini-2.0-flash' });

      const result = await model.generateContent({
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Input:\n${userPrompt}` }] }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        }
      });

      const response = await result.response;
      const content = response.text();
      
      // Extract tokens from metadata
      const tokensUsed = response.usageMetadata?.totalTokenCount || 0;

      return {
        content: content || '{}',
        tokensUsed,
      };
    } catch (err: any) {
      throw new Error(`Gemini Provider generation error: ${err.message}`);
    }
  }
}

// 2. OPENAI PROVIDER IMPLEMENTATION (gpt-4o-mini fallback)
export class OpenAIProvider implements AIProvider {
  private openai: OpenAI;

  constructor(apiKey: string) {
    this.openai = new OpenAI({ apiKey });
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<ProviderResponse> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        response_format: { type: 'json_object' }
      });

      const content = completion.choices[0]?.message?.content || '{}';
      const tokensUsed = completion.usage?.total_tokens || 0;

      return {
        content,
        tokensUsed,
      };
    } catch (err: any) {
      throw new Error(`OpenAI Provider generation error: ${err.message}`);
    }
  }
}

// 3. GROQ PROVIDER IMPLEMENTATION (OpenAI-compatible chat completions)
// Model default is openai/gpt-oss-120b: the Llama models are
// Enterprise-only on the owner's Groq account (proven 2026-12-09 via
// Strasend, whose identical call shape passes on gpt-oss-120b).
export class GroqProvider implements AIProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  }

  get modelName(): string {
    return this.model;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<ProviderResponse> {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.7,
          // Dialogue scripts (cast + 6-8 scenes) are long; without an
          // explicit ceiling the provider truncates the JSON and every
          // dialogue create fails validation (2026-12-16).
          max_tokens: 8000,
        }),
      });
      const json: any = await res.json().catch(() => undefined);
      if (!res.ok) {
        throw new Error(
          `Groq returned ${res.status}: ${JSON.stringify(json)?.slice(0, 300) ?? ''}`
        );
      }
      const content = json?.choices?.[0]?.message?.content;
      if (typeof content !== 'string') throw new Error('Groq returned no content');
      return {
        content,
        tokensUsed: json?.usage?.total_tokens || 0,
      };
    } catch (err: any) {
      throw new Error(`Groq Provider generation error: ${err.message}`);
    }
  }
}

// 4. MOCK PROVIDER FOR LOCAL DEVELOPMENT (Bypasses active credential checks)
export class MockAIProvider implements AIProvider {
  async generate(systemPrompt: string, userPrompt: string): Promise<ProviderResponse> {
    // Determine the agent type from the system prompt keywords
    let content = '{}';
    
    if (systemPrompt.includes('Brand Intelligence Agent')) {
      content = JSON.stringify({
        brandScore: 84,
        scoreBreakdown: { clarity: 21, differentiation: 22, resonance: 20, consistency: 21 },
        positioning: "The premium digital operating standard for scaling direct-to-consumer lifestyle brands.",
        voiceProfile: {
          tone: "Authoritative, precise, minimalist, and highly confident.",
          personality: ["Expert", "Sleek", "Swiss-Modernist", "Data-driven"],
          vocabulary: ["leveraged", "optimization", "precision", "intelligence"],
          avoid: ["lorem ipsum", "disruptive", "synergistic", "game-changing"]
        },
        personas: [
          {
            name: "Eco-Conscious Millennial Founder",
            role: "Founder & Creative Director",
            ageRange: "28-40",
            painPoints: ["Scaling digital presence without diluting brand value", "High acquisition costs on paid social"],
            goals: ["Build organic community", "Increase repeat customer rates"],
            platforms: ["Instagram", "Pinterest", "LinkedIn"],
            messagingAngle: "Direct focus on raw supply-chain transparency and modernist design aesthetics."
          }
        ],
        contentPillars: [
          {
            name: "Process Integrity",
            description: "Deep dives into how the products are designed and sourced.",
            contentTypes: ["Video reels", "Carousel blueprints"],
            frequency: "2x weekly"
          }
        ],
        competitorGaps: ["Lack of clear aesthetic consistency in active competitor ads."],
        growthOpportunities: ["Build custom community email channels around design stories."],
        immediateActions: ["Audit current Instagram grid for typographic consistency.", "Publish first supply chain thread."]
      });
    } else if (systemPrompt.includes('Copywriting Specialist Agent')) {
      content = JSON.stringify({
        headline: "Aesthetic Precision Meets Performance.",
        primaryCopy: "Stop chasing algorithms. Start building brand memory. Brandavox is the command center designed for modern digital agencies to streamline strategies, creative assets, and client metrics under a single Swiss Modernist dashboard interface.",
        cta: "Request Workspace Access",
        variations: [
          {
            headline: "Your Agency, Structured.",
            primaryCopy: "Combine brand intelligence, content planning, and CRM metrics. Build a secure, multi-tenant home for client campaign management.",
            cta: "Initialize Command Center"
          }
        ],
        hashtags: ["AgencyLife", "SwissDesign", "AICreative", "BrandIntelligence"],
        optimizationNotes: "Copy is formatted using short, punchy paragraphs. Leverages authority-driven hooks to filter out casual seekers."
      });
    } else if (systemPrompt.includes('Content Strategy Planner Agent')) {
      content = JSON.stringify({
        calendar: [
          {
            date: "Day 1",
            platform: "linkedin",
            concept: "Why agency workspaces fail without organizational memory",
            caption: "Most agencies bleed client intelligence. When team members leave, campaign history leaves with them. Here is how we build a central operational brain...",
            hashtags: ["AgencyOperations", "FutureOfWork"],
            hook: "Your agency is leaking intelligence.",
            contentType: "text"
          },
          {
            date: "Day 3",
            platform: "instagram",
            concept: "Swiss modernist agency layout concept reveal",
            caption: "Design is not just decoration. It is structural clarity. Sneak peek into the Brandavox UI command shell layout...",
            hashtags: ["MinimalistDesign", "UIUX"],
            hook: "Bloomberg Terminal meets Linear.",
            contentType: "carousel"
          }
        ],
        engagementHooks: ["Ask founders to share their single biggest operational leakage.", "Poll on dark vs light mode design defaults."],
        strategyNotes: "Ensure high visual contrast on Instagram slides. Cross-post LinkedIn text highlights to personal handles."
      });
    } else if (systemPrompt.includes('Creative Video Director Agent')) {
      content = JSON.stringify({
        hook: "Show a Bloomberg Terminal screenshot, then cut instantly to a sleek, dark code dashboard.",
        scenes: [
          {
            sceneNumber: 1,
            visual: "Hands typing code on a mechanical keyboard. High contrast lighting.",
            voiceover: "They told you to use another generic SaaS. So we built this instead.",
            duration: 5,
            cameraAngle: "Extreme close-up macro lens",
            editingNote: "Fast cut, whip pan transition"
          }
        ],
        music: "Subtle, ambient industrial synth beat",
        editingDirections: "Fast, rhythmic editing tempo. Keep colors desaturated with warm orange highlights.",
        cta: "Click the link to initialize your workspace today."
      });
    } else if (systemPrompt.includes('Lead CRM Analyst Agent')) {
      content = JSON.stringify({
        healthScore: 68,
        riskLevel: "medium",
        churnProbability: 0.35,
        healthFactors: {
          communication: 55,
          projectSuccess: 80,
          revenueGrowth: 75,
          satisfaction: 62
        },
        insights: ["Client response times have slowed by 40% over the last 30 days.", "Project deliverables are 100% on schedule, but client reviews are delayed."],
        recommendations: ["Initiate a sync call to align on review cycles.", "Present upcoming expansion strategy to re-engage director."],
        upsellOpportunities: [
          {
            service: "AI Content Automation Engine",
            rationale: "Client has expressed pain points around post writing speed.",
            estimatedValue: 1200.00
          }
        ],
        immediateActions: ["Schedule account review sequence.", "Send turnaround survey link."]
      });
    } else if (systemPrompt.includes('Story Architect Agent')) {
      content = JSON.stringify({
        title: "The Drummer Who Heard the Forest",
        hook: "He was told never to beat the drum after dark — and the one night he did, the forest answered back.",
        logline: "A young drummer breaks his village's oldest rule to save his sister, and learns why the rule was made.",
        scenes: [
          {
            sceneNumber: 1,
            act: 1,
            visual: "A small village at dusk, cooking fires lit, an old drummer polishing a tall wooden drum outside his hut.",
            imagePrompt: "African village at dusk, an elderly drummer polishing a tall carved wooden drum outside a mud-brick hut, warm firelight, cinematic still, earthy tones, photorealistic",
            voiceover: "In the village of Umunna, one law was older than the chief himself: the drum must never sound after dark.",
            caption: "The drum must never sound after dark",
            duration: 6,
            motion: "zoom-in"
          },
          {
            sceneNumber: 2,
            act: 1,
            visual: "A young boy, Kamsi, watches his grandfather's hands on the drum, eyes full of questions.",
            imagePrompt: "Young African boy watching his grandfather's hands resting on a tall carved wooden drum, firelight glow, close-up, cinematic still, photorealistic",
            voiceover: "Young Kamsi asked why, every harmattan of his life. His grandfather only smiled and said: 'Because the forest is listening.'",
            caption: "Because the forest is listening",
            duration: 6,
            motion: "static"
          },
          {
            sceneNumber: 3,
            act: 2,
            visual: "Night. A small girl wanders toward the dark tree line, chasing a firefly, while the village sleeps.",
            imagePrompt: "Small African girl at night walking toward a dark forest tree line chasing a glowing firefly, moonlight, tense mood, cinematic still, photorealistic",
            voiceover: "Then came the night his little sister followed a firefly past the last compound — into the trees that had no paths.",
            caption: "She followed the firefly into the trees",
            duration: 6,
            motion: "pan-right"
          },
          {
            sceneNumber: 4,
            act: 2,
            visual: "Kamsi stands before the great drum in the dark, hands trembling above the skin, the village asleep behind him.",
            imagePrompt: "Young African boy standing before a tall carved drum in darkness, hands trembling above the drum skin, moonlight rim light, cinematic still, photorealistic",
            voiceover: "No torch could find her. No voice could reach her. Kamsi stood before the drum, and broke the oldest law in Umunna.",
            caption: "He broke the oldest law",
            duration: 7,
            motion: "zoom-in"
          },
          {
            sceneNumber: 5,
            act: 3,
            visual: "Deep forest at night: fireflies rise in thousands between the trees, lighting a path, as the drum's sound rolls through the dark.",
            imagePrompt: "Deep African forest at night with thousands of fireflies rising between tall trees forming a glowing path, magical realism, cinematic still, photorealistic",
            voiceover: "The forest answered — not with anger, but with light. Ten thousand fireflies rose, and made a road of gold between the trees.",
            caption: "The forest answered with light",
            duration: 7,
            motion: "zoom-out"
          },
          {
            sceneNumber: 6,
            act: 3,
            visual: "Dawn. The grandfather embraces both children beside the drum as the village gathers, the old man laughing through tears.",
            imagePrompt: "African village at dawn, elderly drummer embracing a young boy and small girl beside a tall carved drum, villagers gathering, warm golden light, cinematic still, photorealistic",
            voiceover: "The law was never to keep the drum silent. It was to keep its voice for the night it was truly needed. Some rules are not chains — they are savings.",
            caption: "Some rules are savings, not chains",
            duration: 8,
            motion: "static"
          }
        ],
        music: "Solo talking drum and soft strings, sparse in Act 1, heartbeat rhythm in Act 2, warm full strings at dawn.",
        editingDirections: "Slow push-ins on story beats, captions bottom-centre in a clean sans-serif, firefly glow carried as the visual motif across Act 3.",
        cta: "Follow for a new story every week — and tell us the oldest rule in your own village."
      });
    } else if (systemPrompt.includes('Client Recovery & Win-Back Agent')) {
      content = JSON.stringify({
        recoveryPlan: ["Establish communication parity", "Deliver quick-win design assets", "Re-contract under performance deliverables"],
        emailSequence: [
          {
            subject: "Realigning our strategy for Pulse Retail",
            body: "Hi Team,\n\nI noticed our communication has slowed, and I want to ensure we are fully aligned on the creative strategy for this quarter. We've drafted 3 new visual direction hooks that address your paid social acquisition challenges.\n\nLet's do a quick 10-minute sync tomorrow.",
            sendDay: 1
          }
        ],
        priorityActions: ["Draft email win-back template.", "Prepare custom video campaign draft."],
        timeline: "14-day recovery track"
      });
    }

    return {
      content,
      tokensUsed: 1250, // mock count
    };
  }
}

// 5. PROVIDER SELECTOR UTILITY
// Selection rule (owner env contract, 2026-12-09): when GROQ_API_KEY is
// set the Architect uses Groq; else Gemini; else OpenAI; else the mock.
export function getAIProvider(): AIProvider {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  // Verify if they are placeholders or missing
  const isValid = (key: string | undefined) => {
    return key && key.trim() !== '' && !key.includes('your-');
  };

  if (isValid(groqKey)) {
    return new GroqProvider(groqKey!);
  } else if (isValid(geminiKey)) {
    return new GeminiProvider(geminiKey!);
  } else if (isValid(openaiKey)) {
    return new OpenAIProvider(openaiKey!);
  }

  // Fallback to Mock Provider for local development
  return new MockAIProvider();
}

// Async resolver honouring the full selection order (2026-12-09):
//   1. Groq key from the Super-Admin secrets store (owner pastes it in the
//      Zreela admin Integrations field; stored encrypted, never shown back)
//   2. GROQ_API_KEY env
//   3. Gemini / OpenAI env (via getAIProvider)
//   4. Mock
export async function resolveAIProvider(): Promise<AIProvider> {
  try {
    const { getStoredProviderKey } = await import('@/lib/platform/secrets');
    const storedGroq = await getStoredProviderKey('groq');
    if (storedGroq) return new GroqProvider(storedGroq);
  } catch {
    // Secrets store unavailable — fall through to env-based selection.
  }
  return getAIProvider();
}
