'use client';

// Long-Form Drama studio (2026-12-13) — 8–11 minute Part dramas:
// character bible, scene beats, dialogue shots, burned-caption cues,
// cost ledger with a hard budget gate, and honest engine status.
// The free image-motion route is live today; true-motion engines are
// costed but not connected, and this page says so plainly instead of
// simulating a render.

import React, { useMemo, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Clapperboard, Download, Info, TriangleAlert } from 'lucide-react';
import {
  LONGFORM_ENGINES,
  NGN_PER_USD,
  buildLongformPlan,
  captionsToSrt,
  type LongformEngineId,
} from '@/lib/longform/plan';
import { NATIVE_VOICES } from '@/lib/voice/catalog';

const SAMPLE_CAST = [
  'Chiamaka | 34 | trader, lead | Day 1: blue ankara dress | en-NG-EzinneNeural',
  'Emeka | 38 | husband, driver | Day 1: checked shirt and trousers | en-NG-AbeoNeural',
  'Mama Ngozi | 62 | mother-in-law | Day 1: wrapper and blouse, head tie | en-NG-EzinneNeural',
  'Pastor Ike | 50 | family pastor | Day 1: plain suit, no tie | en-NG-AbeoNeural',
  'Adaeze | 16 | daughter | Day 1: school uniform | en-NG-EzinneNeural',
].join('\n');

const SAMPLE_SCENES = [
  'School gate | Hook: fees paid by a stranger',
  'Adaeze: Mummy, they said my fees were paid by a woman who is not you.',
  'Chiamaka: Paid? By who? I have not paid one kobo this term.',
  'Adaeze: The bursar said the woman comes every term. Six years now.',
  '',
  'Family home, evening | Emeka denies; Mama Ngozi goes quiet',
  'Chiamaka: Emeka, somebody has been paying Adaeze school fees for six years.',
  'Emeka: Six years? And you are just telling me today?',
  'Mama Ngozi: Hmm. This teller colour... I have seen it before.',
  'Chiamaka: Mama, you know something. Talk now.',
  '',
  'Market stall | Reveal 1: same handwriting, six years',
  'Chiamaka: Look at it. Same handwriting, every term, six years.',
  'Emeka: This hand... Chiamaka, I know this hand.',
  'Chiamaka: Then say the name. Say it here.',
  '',
  'Church office | The payer asked for prayers, never a name',
  'Pastor Ike: She asked me to pray for Adaeze every term. She never gave a name.',
  'Chiamaka: Pastor, a stranger does not pay fees for six years.',
  'Pastor Ike: She is not a stranger to this family, my daughter.',
  '',
  'Family home, night | Reveal 2: the first wife believed dead',
  'Mama Ngozi: It is Funke. Emeka first wife. The one we buried in our hearts.',
  'Emeka: Mama! Funke died in that accident. We saw the report.',
  'Mama Ngozi: We saw a report. We never saw her body.',
  '',
  'Adaeze room | The question that breaks the house',
  'Adaeze: Then who have I been calling Mummy all my life?',
  'Chiamaka: Adaeze, look at me. I raised you. I am here.',
  'Adaeze: But she paid. Every term. Why did nobody tell me?',
  '',
  'Family home, morning | Cliffhanger: next payment dated tomorrow',
  'Emeka: The last page. Next payment already made. Dated tomorrow.',
  'Chiamaka: With a phone number. Emeka, call it. Call it now.',
  'Mama Ngozi: If that phone rings, this house will never be the same.',
].join('\n');

function parseCast(text: string) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [name = '', age = '', role = '', wardrobe = '', voiceId = ''] = l.split('|').map((p) => p.trim());
      return { name, age, role, wardrobe, voiceId };
    })
    .filter((c) => c.name);
}

function parseScenes(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .map((lines) => {
      const [head, ...dialogue] = lines;
      const [location = head, beat = ''] = head.split('|').map((p) => p.trim());
      return { location, beat, dialogue };
    });
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const inputCls =
  'w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent';
const labelCls = 'block text-text-muted font-semibold uppercase tracking-wider mb-1';

export default function LongformPage() {
  const [title, setTitle] = useState('The Woman Who Paid the School Fees');
  const [part, setPart] = useState(1);
  const [logline, setLogline] = useState('A mother learns a stranger has paid her daughter school fees for six years.');
  const [hookLine, setHookLine] = useState('Mummy, they said my fees were paid by a woman who is not you.');
  const [proofObject, setProofObject] = useState('Faded bank teller booklet');
  const [castText, setCastText] = useState(SAMPLE_CAST);
  const [scenesText, setScenesText] = useState(SAMPLE_SCENES);
  const [engineId, setEngineId] = useState<LongformEngineId>('free-image-motion');
  const [budgetCap, setBudgetCap] = useState(35000);
  const [retryCap, setRetryCap] = useState(3);

  const plan = useMemo(
    () =>
      buildLongformPlan({
        title,
        part,
        logline,
        hookLine,
        proofObject,
        cast: parseCast(castText),
        scenes: parseScenes(scenesText),
        engineId,
        budgetCapNgn: budgetCap,
        retryCap,
      }),
    [title, part, logline, hookLine, proofObject, castText, scenesText, engineId, budgetCap, retryCap],
  );

  const engine = LONGFORM_ENGINES.find((e) => e.id === engineId) ?? LONGFORM_ENGINES[0];
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'longform';

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Long-Form Drama"
        description="8–11 minute Part dramas: character bible, dialogue shots, burned captions and a hard cost gate."
      />

      <div className="p-4 bg-surface border border-border-custom rounded-card flex items-start gap-3 text-text-muted leading-relaxed">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
        <p>
          The free route is live today: Zreela image-motion with native African voices and burned
          captions, labelled honestly. True generated motion (Wan / Seedance class) is costed below
          at ₦{NGN_PER_USD.toLocaleString()}/$ list prices but is <strong>not connected yet</strong> —
          it needs a provider account, a key and an approved budget. This studio banks the full
          production pack so a Part can start the day funding lands. Nothing here simulates a render.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <div className="bg-surface border border-border-custom p-6 rounded-card space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-border-custom">
            <Clapperboard className="w-4 h-4 text-accent" />
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">Production pack</h3>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Title</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Part</label>
              <input className={inputCls} type="number" min={1} value={part} onChange={(e) => setPart(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Logline</label>
            <input className={inputCls} value={logline} onChange={(e) => setLogline(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Hook line (first 3 seconds)</label>
            <input className={inputCls} value={hookLine} onChange={(e) => setHookLine(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Proof object (cliffhanger payoff)</label>
            <input className={inputCls} value={proofObject} onChange={(e) => setProofObject(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Character bible — name | age | role | wardrobe lock | voice id</label>
            <textarea className={`${inputCls} font-mono`} rows={6} value={castText} onChange={(e) => setCastText(e.target.value)} />
            <p className="text-text-muted mt-1">
              Voices: {NATIVE_VOICES.filter((v) => v.country === 'Nigeria').map((v) => `${v.name} (${v.id})`).join(', ')} and{' '}
              {NATIVE_VOICES.length - 2} more African voices in the Voice studio.
            </p>
          </div>
          <div>
            <label className={labelCls}>Scenes — blank line between scenes; first line: location | beat</label>
            <textarea className={`${inputCls} font-mono`} rows={16} value={scenesText} onChange={(e) => setScenesText(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Engine</label>
              <select className={inputCls} value={engineId} onChange={(e) => setEngineId(e.target.value as LongformEngineId)}>
                {LONGFORM_ENGINES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Budget cap ₦</label>
              <input className={inputCls} type="number" min={0} step={1000} value={budgetCap} onChange={(e) => setBudgetCap(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Retry cap / shot</label>
              <input className={inputCls} type="number" min={0} max={5} value={retryCap} onChange={(e) => setRetryCap(Number(e.target.value))} />
            </div>
          </div>
          <p className="text-text-muted leading-relaxed">{engine.note}</p>
        </div>

        <div className="space-y-6">
          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-3">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">
              {plan.title} — Part {plan.part}
            </h3>
            <p className="text-text-muted">
              Runtime {(plan.runtimeSeconds / 60).toFixed(1)} min · {plan.shots.length} shots ·{' '}
              {plan.spokenWords} spoken words · {plan.captions.length} caption cues
            </p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="border border-border-custom rounded-card p-3">
                <div className="text-text-muted uppercase tracking-wider">One pass</div>
                <div className="text-base font-bold text-text-primary">₦{plan.cost.onePassNgn.toLocaleString()}</div>
              </div>
              <div className="border border-border-custom rounded-card p-3">
                <div className="text-text-muted uppercase tracking-wider">Realistic (2x)</div>
                <div className="text-base font-bold text-text-primary">₦{plan.cost.realisticNgn.toLocaleString()}</div>
              </div>
              <div className="border border-border-custom rounded-card p-3">
                <div className="text-text-muted uppercase tracking-wider">Worst case</div>
                <div className="text-base font-bold text-text-primary">₦{plan.cost.worstCaseNgn.toLocaleString()}</div>
              </div>
            </div>
            <p className={plan.cost.withinBudget ? 'text-text-muted' : 'text-red-400 font-semibold'}>
              {plan.cost.withinBudget
                ? `Inside the ₦${plan.cost.budgetCapNgn.toLocaleString()} cap. Generation stops at the cap, never past it.`
                : `Over the ₦${plan.cost.budgetCapNgn.toLocaleString()} cap — it covers about ${plan.cost.affordableShots} of ${plan.shots.length} shots.`}
            </p>
            <p className="text-text-muted leading-relaxed">{plan.honestStatus}</p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => download(`${slug}-part${part}-production-pack.json`, JSON.stringify(plan, null, 2), 'application/json')}
                className="py-2.5 px-4 bg-accent hover:bg-accent-hover text-white font-semibold rounded-sm inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Production pack (JSON)
              </button>
              <button
                onClick={() => download(`${slug}-part${part}-captions.srt`, captionsToSrt(plan.captions), 'text/plain')}
                className="py-2.5 px-4 border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2 hover:border-accent transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Captions (SRT)
              </button>
            </div>
          </div>

          {plan.warnings.length > 0 && (
            <div className="bg-surface border border-border-custom p-6 rounded-card space-y-2">
              <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary flex items-center gap-2">
                <TriangleAlert className="w-4 h-4 text-accent" /> Format checks
              </h3>
              {plan.warnings.map((w) => (
                <p key={w} className="text-text-muted leading-relaxed">• {w}</p>
              ))}
            </div>
          )}

          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-2 max-h-[420px] overflow-y-auto">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">Shot list</h3>
            {plan.shots.map((s) => (
              <p key={s.shot} className="text-text-muted leading-relaxed">
                <span className="text-text-primary font-semibold">
                  #{s.shot} · {Math.floor(s.startAt / 60)}:{String(s.startAt % 60).padStart(2, '0')} · {s.location}
                </span>{' '}
                — {s.speaker}: “{s.line}” ({s.seconds}s)
              </p>
            ))}
          </div>

          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-2">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">QA checklist</h3>
            {plan.qaChecklist.map((q) => (
              <p key={q} className="text-text-muted leading-relaxed">• {q}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
