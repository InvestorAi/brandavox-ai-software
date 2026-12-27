'use client';
import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { NATIVE_VOICES } from '@/lib/voice/catalog';
import { CAMERA_MOVES, SHOT_PRESETS, buildDirectedPrompt, checkOneAction, findMove, findShot } from '@/lib/story/shot-director';
import { ArrowRight, Camera, Captions, Clapperboard, Copy, Download, Film, Image as ImageIcon, Mic, ScrollText, Scissors, Video } from 'lucide-react';

const TEMPLATES = {
  wisdom: { label: 'Elderly Wisdom', title: 'Let Today Be Enough', story: 'At my age, I have learned one quiet truth. Peace is not having everything. Peace is knowing what to release. Release the argument you cannot win. Hold your family close. Hold your faith closer. And let today be enough.', character: 'Wise elderly Nigerian woman, ankara dress and head tie, sitting by a window in warm morning light, holding a small notebook, calm expression, photorealistic, vertical portrait', action: 'she closes her notebook slowly' },
  business: { label: 'Business Lesson', title: 'Know Your Money', story: 'Many shop owners sell every day and still do not see their money. The problem is not always low sales. Sometimes the problem is bad records. Write who is owing you. Write what you spent. Know your money before the month ends.', character: 'Confident Nigerian shop owner standing in a bright small shop, shelves of goods behind, holding a record book, photorealistic', action: 'she opens the record book on the counter' },
  church: { label: 'Church Teaching', title: 'Prepare Before Sunday', story: 'A calm Sunday starts before service. Songs ready. Verses ready. The media team is not searching under pressure. Preparation is also ministry. It is care for the whole church.', character: 'Calm Nigerian church media volunteer at a presentation desk before service, warm light, photorealistic', action: 'he checks the song list on the screen' },
} as const;
type TemplateId = keyof typeof TEMPLATES;

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function stamp(s: number) { const m = Math.floor(s / 60), sec = Math.floor(s % 60), ms = Math.round((s % 1) * 1000); return `00:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')},${String(ms).padStart(3,'0')}`; }

/** Simple wireframe sketch of where the camera and subject sit. */
function ShotWireframe({ moveId }: { moveId: string }) {
  const shot = findMove(moveId);
  const w = shot.wire;
  const cx = w.subject.x + w.subject.w / 2;
  const cy = w.subject.y + w.subject.h / 2;
  return (
    <svg viewBox="0 0 100 100" className="w-full max-w-[220px] aspect-square bg-background border border-border-custom rounded-sm" role="img" aria-label={`Wireframe sketch for ${shot.name}: camera position and subject framing`}>
      {w.horizonY > 0 && <line x1="0" y1={w.horizonY} x2="100" y2={w.horizonY} stroke="currentColor" strokeOpacity="0.25" strokeDasharray="3 3" />}
      {w.frame === 'windshield' && <path d="M12 96 L26 34 Q50 22 74 34 L88 96" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2.5" />}
      {w.frame === 'shoulder' && <ellipse cx="18" cy="86" rx="17" ry="22" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeOpacity="0.5" />}
      <line x1={w.camera.x} y1={w.camera.y} x2={cx} y2={cy} stroke="#00B6FF" strokeOpacity="0.7" strokeDasharray="2 2" />
      <rect x={w.subject.x} y={w.subject.y} width={w.subject.w} height={w.subject.h} fill="#2262FF" fillOpacity="0.16" stroke="#2262FF" strokeWidth="1.6" rx="3" />
      <circle cx={cx} cy={w.subject.y + Math.min(9, w.subject.h / 4)} r={Math.max(3, w.subject.w / 4)} fill="none" stroke="#2262FF" strokeWidth="1.4" />
      <g transform={`translate(${w.camera.x} ${w.camera.y})`}>
        <rect x="-5" y="-3.5" width="10" height="7" rx="1.5" fill="#0E0E10" stroke="#00B6FF" strokeWidth="1.2" />
        <circle r="2" fill="#00B6FF" />
      </g>
      <text x={w.camera.x} y={Math.min(99, w.camera.y + 9)} textAnchor="middle" fontSize="5.5" fill="currentColor" fillOpacity="0.7">camera</text>
      <text x={cx} y={Math.min(99, w.subject.y + w.subject.h + 7)} textAnchor="middle" fontSize="5.5" fill="currentColor" fillOpacity="0.7">subject</text>
    </svg>
  );
}

export default function WorkflowPage() {
  const [template, setTemplate] = useState<TemplateId>('wisdom');
  const [title, setTitle] = useState<string>(TEMPLATES.wisdom.title);
  const [story, setStory] = useState<string>(TEMPLATES.wisdom.story);
  const [character, setCharacter] = useState<string>(TEMPLATES.wisdom.character);
  const [voiceId, setVoiceId] = useState('en-NG-EzinneNeural');
  const [ageStyle, setAgeStyle] = useState('elder');
  const [aspect, setAspect] = useState<'9:16' | '16:9'>('9:16');
  // Shot Director: exactly one shot, one action, one camera move.
  const [shotId, setShotId] = useState('medium');
  const [moveId, setMoveId] = useState('push-in');
  const [action, setAction] = useState<string>(TEMPLATES.wisdom.action);
  const [copied, setCopied] = useState(false);
  // Generate Voice: existing Zreela voice engine, honest cost shown.
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const captions = useMemo(() => {
    const parts = story.split(/(?<=[.!?])\s+/).map((p) => p.trim()).filter(Boolean);
    return parts.reduce<Array<{ text: string; start: number; end: number }>>((acc, text) => {
      const start = acc.length ? acc[acc.length - 1].end + 0.2 : 0.5;
      const dur = Math.max(2.2, text.split(/\s+/).length * 0.42);
      acc.push({ text, start: Number(start.toFixed(2)), end: Number((start + dur).toFixed(2)) });
      return acc;
    }, []);
  }, [story]);

  const shot = findShot(shotId);
  const move = findMove(moveId);
  const actionWarning = checkOneAction(action);
  const directedPrompt = buildDirectedPrompt({ character, action, shotId, moveId, aspect });
  const storyChars = story.trim().length;
  const voiceTooLong = storyChars > 1200;

  const pkg = {
    format: 'brandavox.storyflow.v1', title, story, voiceId, ageStyle, characterPrompt: character, aspect, captions,
    shotDirector: {
      rule: 'One shot, one action, one camera move per scene.',
      shot: { id: shot.id, name: shot.name },
      action: action.trim(),
      cameraMove: { id: move.id, name: move.name, lens: move.lens, height: move.height, distance: move.distance },
      directedPrompt,
    },
    motion: 'Image motion with camera movement. Free route does not truly lip sync or talk.',
    createdWith: 'Zreela Story Flow',
  };
  const srt = captions.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
  const shotPlan = [
    `Shot plan: ${title}`, '',
    'Rule: one shot, one action, one camera move per scene.', '',
    `Shot: ${shot.name}`, `Meaning: ${shot.meaning}`, `Use when: ${shot.when}`, '',
    `One action: ${action.trim()}`, '',
    `Camera move: ${move.name}`, `Meaning: ${move.meaning}`, `Use when: ${move.when}`,
    `Lens: ${move.lens}`, `Camera height: ${move.height}`, `Distance: ${move.distance}`, '',
    'Directed prompt:', directedPrompt, '',
  ].join('\n');
  const input = 'w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent';
  const pickBtn = (active: boolean) => `px-3 py-2 rounded-sm font-semibold text-left ${active ? 'bg-accent text-white' : 'bg-background text-text-primary border border-border-custom'}`;
  const nodes = [
    { icon: ScrollText, name: '1. Story', note: 'Write or paste your story' },
    { icon: Mic, name: '2. Voice', note: 'Real African voice, elder styling available' },
    { icon: ImageIcon, name: '3. Character', note: 'One clear character image prompt' },
    { icon: Film, name: '4. Motion', note: 'Image motion, honest label' },
    { icon: Captions, name: '5. Captions', note: 'Timed from your story' },
    { icon: Download, name: '6. Export', note: 'Package for Strimecut' },
  ];

  const generateVoice = async () => {
    setVoiceError(null);
    setVoiceBusy(true);
    try {
      const res = await fetch('/api/voice/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: story.trim(), voiceId, age: ageStyle }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || 'Voice generation failed. Try again in a moment.');
      }
      const blob = await res.blob();
      setAudioUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return URL.createObjectURL(blob); });
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Voice generation failed. Try again in a moment.');
    } finally {
      setVoiceBusy(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      <PageHeader title="Story Flow" description="Our connected workflow. Story to voice to character to motion to captions to export, in one place." />
      <div className="flex flex-wrap items-stretch gap-2">
        {nodes.map((n, i) => (
          <React.Fragment key={n.name}>
            <div className="flex-1 min-w-[130px] bg-surface border border-border-custom rounded-card p-3">
              <n.icon className="w-5 h-5 text-accent mb-2" />
              <p className="font-bold text-text-primary">{n.name}</p>
              <p className="text-text-muted mt-1 leading-relaxed">{n.note}</p>
            </div>
            {i < nodes.length - 1 && <ArrowRight className="w-4 h-4 self-center text-accent shrink-0" />}
          </React.Fragment>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="bg-surface border border-border-custom rounded-card p-4 space-y-3">
          <h3 className="font-bold text-sm text-text-primary">Start with a template</h3>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
              <button key={id} onClick={() => { setTemplate(id); setTitle(TEMPLATES[id].title); setStory(TEMPLATES[id].story); setCharacter(TEMPLATES[id].character); setAction(TEMPLATES[id].action); }} className={`px-3 py-2 rounded-sm font-semibold ${template === id ? 'bg-accent text-white' : 'bg-background text-text-primary border border-border-custom'}`}>{TEMPLATES[id].label}</button>
            ))}
          </div>
          <label className="block"><span className="text-text-muted font-semibold">Title</span><input className={input} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="block"><span className="text-text-muted font-semibold">Story</span><textarea className={input} rows={7} value={story} onChange={(e) => setStory(e.target.value)} /></label>
          <label className="block"><span className="text-text-muted font-semibold">Character image prompt</span><textarea className={input} rows={3} value={character} onChange={(e) => setCharacter(e.target.value)} /></label>
        </section>

        <section className="bg-surface border border-border-custom rounded-card p-4 space-y-3">
          <h3 className="font-bold text-sm text-text-primary">Voice, size and captions</h3>
          <label className="block"><span className="text-text-muted font-semibold">Voice</span>
            <select className={input} value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
              {NATIVE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.name} — {v.country} {v.gender}</option>)}
            </select></label>
          <label className="block"><span className="text-text-muted font-semibold">Age styling</span>
            <select className={input} value={ageStyle} onChange={(e) => setAgeStyle(e.target.value)}>
              <option value="adult">Adult</option><option value="elder">Elder styling</option><option value="young">Young styling</option>
            </select></label>
          <div className="flex gap-2">
            {(['9:16', '16:9'] as const).map((a) => <button key={a} onClick={() => setAspect(a)} className={`px-3 py-2 rounded-sm font-semibold ${aspect === a ? 'bg-accent text-white' : 'bg-background text-text-primary border border-border-custom'}`}>{a} {a === '9:16' ? 'Shorts and Reels' : 'YouTube long'}</button>)}
          </div>
          <div className="bg-background border border-border-custom rounded-sm p-3 max-h-44 overflow-y-auto space-y-1">
            {captions.map((c, i) => <p key={i} className="text-text-muted"><span className="text-accent font-semibold">{c.start.toFixed(1)}s</span> {c.text}</p>)}
          </div>
          <div className="space-y-2">
            <button onClick={generateVoice} disabled={voiceBusy || voiceTooLong || storyChars === 0} className="px-4 py-2.5 bg-accent text-white font-semibold rounded-sm disabled:opacity-50 inline-flex items-center gap-2">
              <Mic className="w-4 h-4" /> {voiceBusy ? 'Generating voice...' : 'Generate voice for this story'}
            </button>
            <p className="text-text-muted leading-relaxed">
              One generation uses 300 text credits and holds up to 1,200 characters. Your story is {storyChars} characters.
              {voiceTooLong ? ' It is over the limit, so shorten it or split it into parts before generating.' : ''}
              {' '}You must be signed in and your plan must include voice generation. If generation fails, your credits are returned.
            </p>
            {voiceError && <p className="text-red-400 leading-relaxed">{voiceError}</p>}
            {audioUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <audio ref={audioRef} controls src={audioUrl} className="max-w-full" />
                <a href={audioUrl} download="zreela-story-voice.mp3" className="px-3 py-2 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Download className="w-4 h-4" /> Download voice MP3</a>
              </div>
            )}
          </div>
          <p className="text-text-muted leading-relaxed">Honest note: the free route moves the image with camera movement. It does not truly lip sync or talk yet. Planning and directing on this page charge no credits. Generation in Story Studio uses your existing Zreela credits.</p>
        </section>
      </div>

      <section className="bg-surface border border-border-custom rounded-card p-4 space-y-4">
        <div>
          <h3 className="font-bold text-sm text-text-primary inline-flex items-center gap-2"><Camera className="w-4 h-4 text-accent" /> Shot Director</h3>
          <p className="text-text-muted mt-1 leading-relaxed">Direct one scene like a film maker. The rule is simple: one shot, one action, one camera move. Picking a shot and a move here costs no credits. It builds a clear prompt for you.</p>
        </div>

        <div>
          <p className="font-semibold text-text-primary mb-2">1. Choose one shot</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose one shot">
            {SHOT_PRESETS.map((s) => (
              <button key={s.id} role="radio" aria-checked={shotId === s.id} onClick={() => setShotId(s.id)} className={pickBtn(shotId === s.id)}>{s.name}</button>
            ))}
          </div>
          <p className="text-text-muted mt-2 leading-relaxed"><span className="font-semibold text-text-primary">{shot.name}.</span> {shot.meaning} <span className="font-semibold text-text-primary">Use it when:</span> {shot.when}</p>
        </div>

        <div>
          <label className="block">
            <span className="font-semibold text-text-primary">2. Write the one action</span>
            <input className={`${input} mt-2`} value={action} maxLength={200} onChange={(e) => setAction(e.target.value)} placeholder="One simple action, for example: she opens the record book slowly" />
          </label>
          {actionWarning
            ? <p className="text-amber-500 mt-1.5 leading-relaxed">{actionWarning}</p>
            : <p className="text-text-muted mt-1.5">Good. That is one clear action for this shot.</p>}
        </div>

        <div>
          <p className="font-semibold text-text-primary mb-2 inline-flex items-center gap-2"><Video className="w-4 h-4 text-accent" /> 3. Choose one camera move</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose one camera move">
            {CAMERA_MOVES.map((m) => (
              <button key={m.id} role="radio" aria-checked={moveId === m.id} onClick={() => setMoveId(m.id)} className={pickBtn(moveId === m.id)}>{m.name}</button>
            ))}
          </div>
          <div className="grid sm:grid-cols-[auto_1fr] gap-4 mt-3 items-start">
            <ShotWireframe moveId={moveId} />
            <div className="space-y-1.5 text-text-muted leading-relaxed">
              <p><span className="font-semibold text-text-primary">{move.name}.</span> {move.meaning}</p>
              <p><span className="font-semibold text-text-primary">Use it when:</span> {move.when}</p>
              <p><span className="font-semibold text-text-primary">Lens:</span> {move.lens}</p>
              <p><span className="font-semibold text-text-primary">Camera height:</span> {move.height}</p>
              <p><span className="font-semibold text-text-primary">Distance:</span> {move.distance}</p>
            </div>
          </div>
        </div>

        <div className="bg-background border border-border-custom rounded-sm p-3 space-y-2">
          <p className="font-semibold text-text-primary">Your directed prompt</p>
          <p className="text-text-muted leading-relaxed">{directedPrompt}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={async () => { try { await navigator.clipboard.writeText(directedPrompt); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); } }} className="px-3 py-2 bg-accent text-white font-semibold rounded-sm inline-flex items-center gap-2"><Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy prompt'}</button>
            <button onClick={() => setCharacter(directedPrompt)} disabled={!!actionWarning} className="px-3 py-2 bg-background border border-border-custom text-text-primary font-semibold rounded-sm disabled:opacity-50">Use as character prompt</button>
            <button onClick={() => download('shot-plan.txt', shotPlan, 'text/plain')} className="px-3 py-2 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Download className="w-4 h-4" /> Download shot plan</button>
          </div>
          {actionWarning && <p className="text-text-muted">Fix the one action above before using this as your character prompt.</p>}
        </div>
      </section>

      <section className="bg-surface border border-border-custom rounded-card p-4 space-y-3">
        <h3 className="font-bold text-sm text-text-primary">Export and continue</h3>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download('zreela-story-flow.json', JSON.stringify(pkg, null, 2), 'application/json')} className="px-4 py-2.5 bg-accent text-white font-semibold rounded-sm">Download Story Flow package</button>
          <button onClick={() => download('captions.srt', srt, 'text/plain')} className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm">Download captions</button>
          <button onClick={() => download('story.txt', `${title}\n\n${story}\n`, 'text/plain')} className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm">Download story</button>
          <Link href="/story" className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Clapperboard className="w-4 h-4" /> Open Story Studio</Link>
          <a href="https://strimecut.brandavox.com/story-flow" className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Scissors className="w-4 h-4" /> Continue in Strimecut</a>
        </div>
        <p className="text-text-muted">The package now carries your shot, your one action and your camera move, so the plan travels with the story. Next step: render in Story Studio, download the package here, then open it in Strimecut Story Flow for the clip plan and fill frame export settings.</p>
      </section>
    </div>
  );
}
