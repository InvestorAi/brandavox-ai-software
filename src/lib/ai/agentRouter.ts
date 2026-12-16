// Brandavox Central Agent Router
// Location: src/lib/ai/agentRouter.ts

import { z } from 'zod';
import { AgentResponse, AgentType } from '@/types/ai.types';
import { getAIProvider, resolveAIProvider, GeminiProvider, OpenAIProvider, GroqProvider } from './provider';
import { retrieveMemories, buildMemoryContext, extractAndStoreMemories } from './memoryEngine';
import { createServiceClient } from '@/lib/supabase/service';

// Import prompt builders
import brandPrompt from './prompts/brand';
import copyPrompt from './prompts/copy';
import contentPrompt from './prompts/content';
import videoPrompt from './prompts/video';
import crmPrompt from './prompts/crm';
import recoveryPrompt from './prompts/recovery';
import storyPrompt, { buildDialogueSystemPrompt } from './prompts/story';

const promptBuilders: Record<AgentType, (memoryContext: string) => string> = {
  brand: brandPrompt,
  copy: copyPrompt,
  content: contentPrompt,
  video: videoPrompt,
  crm: crmPrompt,
  recovery: recoveryPrompt,
  story: storyPrompt,
};

// ==========================================
// ZOD SCHEMAS FOR AGENT OUTPUT VALIDATION
// ==========================================

export const brandAgentSchema = z.object({
  brandScore: z.number().min(0).max(100),
  scoreBreakdown: z.object({
    clarity: z.number().min(0).max(25),
    differentiation: z.number().min(0).max(25),
    resonance: z.number().min(0).max(25),
    consistency: z.number().min(0).max(25),
  }),
  positioning: z.string(),
  voiceProfile: z.object({
    tone: z.string(),
    personality: z.array(z.string()),
    vocabulary: z.array(z.string()),
    avoid: z.array(z.string()),
  }),
  personas: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      ageRange: z.string(),
      painPoints: z.array(z.string()),
      goals: z.array(z.string()),
      platforms: z.array(z.string()),
      messagingAngle: z.string(),
    })
  ),
  contentPillars: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      contentTypes: z.array(z.string()),
      frequency: z.string(),
    })
  ),
  competitorGaps: z.array(z.string()),
  growthOpportunities: z.array(z.string()),
  immediateActions: z.array(z.string()),
});

export const copyAgentSchema = z.object({
  headline: z.string(),
  primaryCopy: z.string(),
  cta: z.string(),
  variations: z.array(
    z.object({
      headline: z.string(),
      primaryCopy: z.string(),
      cta: z.string(),
    })
  ),
  hashtags: z.array(z.string()),
  optimizationNotes: z.string(),
});

export const contentAgentSchema = z.object({
  calendar: z.array(
    z.object({
      date: z.string(),
      platform: z.string(),
      concept: z.string(),
      caption: z.string(),
      hashtags: z.array(z.string()),
      hook: z.string(),
      contentType: z.string(),
    })
  ),
  engagementHooks: z.array(z.string()),
  strategyNotes: z.string(),
});

export const videoAgentSchema = z.object({
  hook: z.string(),
  scenes: z.array(
    z.object({
      sceneNumber: z.number(),
      visual: z.string(),
      voiceover: z.string(),
      duration: z.number(),
      cameraAngle: z.string(),
      editingNote: z.string(),
    })
  ),
  music: z.string(),
  editingDirections: z.string(),
  cta: z.string(),
});

export const crmAgentSchema = z.object({
  healthScore: z.number().min(0).max(100),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']),
  churnProbability: z.number().min(0).max(1),
  healthFactors: z.object({
    communication: z.number().min(0).max(100),
    projectSuccess: z.number().min(0).max(100),
    revenueGrowth: z.number().min(0).max(100),
    satisfaction: z.number().min(0).max(100),
  }),
  insights: z.array(z.string()),
  recommendations: z.array(z.string()),
  upsellOpportunities: z.array(
    z.object({
      service: z.string(),
      rationale: z.string(),
      estimatedValue: z.number(),
    })
  ),
  immediateActions: z.array(z.string()),
});

export const recoveryAgentSchema = z.object({
  recoveryPlan: z.array(z.string()),
  emailSequence: z.array(
    z.object({
      subject: z.string(),
      body: z.string(),
      sendDay: z.number(),
    })
  ),
  priorityActions: z.array(z.string()),
  timeline: z.string(),
});

export const storyAgentSchema = z.object({
  title: z.string().max(200),
  hook: z.string().max(1000),
  logline: z.string().max(1000),
  // Dialogue-shaped scripts only: the cast list with voice profiles.
  characters: z
    .array(
      z.object({
        name: z.string().max(80),
        voice: z.object({
          gender: z.enum(['male', 'female']),
          age: z.enum(['child', 'young', 'adult', 'elder']),
          region: z.string().max(80),
        }),
      })
    )
    .max(20)
    .optional(),
  scenes: z
    .array(
      z.object({
        sceneNumber: z.number(),
        act: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        visual: z.string().max(1000),
        imagePrompt: z.string().max(1000),
        voiceover: z.string().max(2000),
        // Dialogue-shaped scripts only: speaker-tagged spoken lines.
        dialogue: z
          .array(z.object({ speaker: z.string().max(80), text: z.string().max(1000) }))
          .max(40)
          .optional(),
        caption: z.string().max(500),
        duration: z.number().min(1).max(30),
        motion: z.enum(['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'static']),
      })
    )
    .min(1)
    .max(60),
  music: z.string().max(500),
  cta: z.string().max(500),
  editingDirections: z.string().max(2000),
});


// Models regularly overshoot the story schema's length caps and use
// near-miss enum values ("young adult", "middle-aged", "zoom_in").
// Dialogue scripts hit this far more than narration ones, which made
// every dialogue create fail validation while narration succeeded
// (2026-12-16). Normalise the obvious near-misses before validating;
// genuinely missing structure still fails and triggers the retry.
type Loose = Record<string, unknown>;
const asLoose = (v: unknown): Loose =>
  v && typeof v === 'object' ? (v as Loose) : {};

function normalizeStoryOutput(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const clip = (v: unknown, max: number) =>
    typeof v === 'string' ? v.slice(0, max) : v;
  const age = (v: unknown) => {
    const a = String(v ?? '').toLowerCase();
    if (a.includes('child') || a.includes('kid') || a.includes('teen')) return 'child';
    if (a.includes('elder') || a.includes('old') || a.includes('senior')) return 'elder';
    if (a.includes('young') || a.includes('youth')) return 'young';
    return 'adult';
  };
  const motion = (v: unknown) => {
    const m = String(v ?? '').toLowerCase().replace(/[ _]/g, '-');
    return ['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'static'].includes(m)
      ? m
      : 'static';
  };
  const out: Loose = { ...(raw as Loose) };
  out.title = clip(out.title, 200);
  out.hook = clip(out.hook, 1000);
  out.logline = clip(out.logline, 1000);
  out.music = clip(out.music, 500);
  out.cta = clip(out.cta, 500);
  out.editingDirections = clip(out.editingDirections, 2000);
  if (Array.isArray(out.characters)) {
    out.characters = out.characters.slice(0, 20).map((entry: unknown) => {
      const c = asLoose(entry);
      const voice = asLoose(c.voice);
      return {
        name: clip(c.name, 80),
        voice: {
          gender: String(voice.gender ?? '').toLowerCase().startsWith('f')
            ? 'female'
            : 'male',
          age: age(voice.age),
          region: clip(voice.region ?? 'Nigerian', 80),
        },
      };
    });
  }
  if (Array.isArray(out.scenes)) {
    out.scenes = out.scenes.slice(0, 60).map((entry: unknown, i: number) => {
      const sc = asLoose(entry);
      return {
        ...sc,
        sceneNumber: Number(sc.sceneNumber) || i + 1,
        act: [1, 2, 3].includes(Number(sc.act)) ? Number(sc.act) : 1,
        visual: clip(sc.visual, 1000),
        imagePrompt: clip(sc.imagePrompt, 1000),
        voiceover: clip(sc.voiceover, 2000),
        caption: clip(sc.caption, 500),
        duration: Math.min(30, Math.max(1, Number(sc.duration) || 8)),
        motion: motion(sc.motion),
        ...(Array.isArray(sc.dialogue)
          ? {
              dialogue: sc.dialogue.slice(0, 40).map((line: unknown) => {
                const d = asLoose(line);
                return { speaker: clip(d.speaker, 80), text: clip(d.text, 1000) };
              }),
            }
          : {}),
      };
    });
  }
  return out;
}

const agentSchemas: Record<AgentType, z.ZodSchema<any>> = {
  brand: brandAgentSchema,
  copy: copyAgentSchema,
  content: contentAgentSchema,
  video: videoAgentSchema,
  crm: crmAgentSchema,
  recovery: recoveryAgentSchema,
  story: storyAgentSchema,
};

// Helper to strip markdown code fences from LLM responses if any
function cleanJsonResponse(content: string): string {
  let cleaned = content.trim();
  if (cleaned.startsWith('```')) {
    // Strip leading code block syntax
    cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, '');
    // Strip trailing code block syntax
    cleaned = cleaned.replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

const isSupabaseConfigured = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url && url.trim() !== '' && !url.includes('your-project');
};

interface RunAgentParams {
  organizationId: string;
  userId?: string;
  agent: AgentType;
  brandId?: string;
  clientId?: string;
  userInput: any;
}

export async function runAgent<T>({
  organizationId,
  userId,
  agent,
  brandId,
  clientId,
  userInput,
}: RunAgentParams): Promise<AgentResponse<T>> {
  const startTime = Date.now();

  try {
    // 1. Retrieve historical organizational learnings for context
    const memories = await retrieveMemories({
      organizationId,
      agent,
      brandId,
      clientId,
    });

    const memoryContext = buildMemoryContext(memories);

    // 2. Fetch specific agent prompt template & build system prompt
    const promptBuilder = promptBuilders[agent];
    if (!promptBuilder) {
      throw new Error(`Unsupported agent type: '${agent}'`);
    }

    let systemPrompt = promptBuilder(memoryContext);
    // Dialogue-shaped story scripts (Netify format) use their own
    // schema + instructions; narration stories keep the default prompt.
    if (
      agent === 'story' &&
      typeof userInput === 'object' &&
      userInput !== null &&
      (userInput as any).format === 'dialogue'
    ) {
      systemPrompt = buildDialogueSystemPrompt(memoryContext);
    }

    // 3. Prepare user input variables
    const userPrompt = typeof userInput === 'string'
      ? userInput
      : JSON.stringify(userInput, null, 2);

    // 4. Resolve AI Provider (secrets-store Groq → env Groq → Gemini →
    // OpenAI → Mock local development fallback)
    const provider = await resolveAIProvider();
    
    let modelName = 'mock-provider';
    if (provider instanceof GroqProvider) {
      modelName = `groq:${provider.modelName}`;
    } else if (provider instanceof GeminiProvider) {
      modelName = 'gemini-2.0-flash';
    } else if (provider instanceof OpenAIProvider) {
      modelName = 'gpt-4o-mini';
    }

    // 5. Execute generation, with one automatic corrective retry.
    // Models occasionally drop required fields (e.g. a story without
    // music/cta/editingDirections) or return malformed JSON; that used
    // to fail the whole create. On a parse or schema-validation
    // failure we retry ONCE, telling the model exactly what was wrong.
    // Callers charge credits only after success, so a failed create
    // is never charged (story route contract).
    const schema = agentSchemas[agent];
    let parsedData: any;
    let tokensUsed = 0;
    let attemptPrompt = userPrompt;
    let lastFailure: string | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      const generated = await provider.generate(systemPrompt, attemptPrompt);
      tokensUsed += generated.tokensUsed;

      try {
        parsedData = JSON.parse(cleanJsonResponse(generated.content));
      } catch (parseErr: any) {
        lastFailure = `Invalid JSON returned by AI provider: ${parseErr.message}`;
        console.warn(
          `JSON parse failure for agent '${agent}' (attempt ${attempt + 1}/2):`,
          parseErr.message
        );
        attemptPrompt =
          `${userPrompt}\n\nYour previous reply was not valid JSON (${parseErr.message}). ` +
          'Reply again with ONLY the complete JSON object, no markdown fences, no commentary.';
        continue;
      }

      if (agent === 'story') parsedData = normalizeStoryOutput(parsedData);
      if (schema) {
        const validationResult = schema.safeParse(parsedData);
        if (!validationResult.success) {
          const issues = validationResult.error.issues
            .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
            .join('; ');
          lastFailure = `Output validation failed: ${issues}`;
          console.warn(
            `Schema validation failure for agent '${agent}' (attempt ${attempt + 1}/2):`,
            issues
          );
          attemptPrompt =
            `${userPrompt}\n\nYour previous reply was missing or invalid in these fields: ${issues}. ` +
            'Reply again with the COMPLETE JSON object including every required field ' +
            '(for stories that includes title, hook, logline, scenes, music, cta and editingDirections), ' +
            'no markdown fences, no commentary.';
          continue;
        }
        parsedData = validationResult.data;
      }

      lastFailure = null;
      break;
    }

    const durationMs = Date.now() - startTime;
    if (lastFailure) {
      console.error(`Agent '${agent}' output failed validation:`, lastFailure);
      return {
        success: false,
        data: null,
        error: 'Generation could not be completed just now. Nothing was charged — please try again.',
        meta: {
          tokensUsed,
          model: modelName,
          generationTimeMs: durationMs,
        },
      };
    }

    // 8. Log generation telemetry to database if Supabase is initialized
    if (isSupabaseConfigured()) {
      try {
        const supabase = createServiceClient();
        const { error } = await supabase.from('ai_generations').insert({
          organization_id: organizationId,
          user_id: userId || null,
          agent,
          prompt: userPrompt,
          response: parsedData,
          tokens_used: tokensUsed,
          generation_time_ms: durationMs,
          model: modelName,
        });

        if (error) throw error;
      } catch (dbErr) {
        console.error('Failed to log AI generation metrics to database:', dbErr);
      }
    }

    // 9. Execute background meta-learning memory extraction (awaited for serverless safety)
    await extractAndStoreMemories({
      organizationId,
      agent,
      generationOutput: parsedData,
      brandId,
      clientId,
    });

    return {
      success: true,
      data: parsedData as T,
      error: null,
      meta: {
        tokensUsed,
        model: modelName,
        generationTimeMs: durationMs,
      },
    };

  } catch (err: any) {
    console.error(`Agent execution failed for type '${agent}':`, err);
    const durationMs = Date.now() - startTime;
    return {
      success: false,
      data: null,
      error: 'Generation could not be completed just now. Nothing was charged — please try again.',
      meta: {
        tokensUsed: 0,
        model: 'failed',
        generationTimeMs: durationMs,
      },
    };
  }
}
