'use client';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { NATIVE_VOICES } from '@/lib/voice/catalog';
import { ArrowRight, Captions, Clapperboard, Download, Film, Image as ImageIcon, Mic, ScrollText, Scissors } from 'lucide-react';

const TEMPLATES = {
  wisdom: { label: 'Elderly Wisdom', title: 'Let Today Be Enough', story: 'At my age, I have learned one quiet truth. Peace is not having everything. Peace is knowing what to release. Release the argument you cannot win. Hold your family close. Hold your faith closer. And let today be enough.', character: 'Wise elderly Nigerian woman, ankara dress and head tie, sitting by a window in warm morning light, holding a small notebook, calm expression, photorealistic, vertical portrait' },
  business: { label: 'Business Lesson', title: 'Know Your Money', story: 'Many shop owners sell every day and still do not see their money. The problem is not always low sales. Sometimes the problem is bad records. Write who is owing you. Write what you spent. Know your money before the month ends.', character: 'Confident Nigerian shop owner standing in a bright small shop, shelves of goods behind, holding a record book, photorealistic' },
  church: { label: 'Church Teaching', title: 'Prepare Before Sunday', story: 'A calm Sunday starts before service. Songs ready. Verses ready. The media team is not searching under pressure. Preparation is also ministry. It is care for the whole church.', character: 'Calm Nigerian church media volunteer at a presentation desk before service, warm light, photorealistic' },
} as const;
type TemplateId = keyof typeof TEMPLATES;

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function stamp(s: number) { const m = Math.floor(s / 60), sec = Math.floor(s % 60), ms = Math.round((s % 1) * 1000); return `00:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')},${String(ms).padStart(3,'0')}`; }

export default function WorkflowPage() {
  const [template, setTemplate] = useState<TemplateId>('wisdom');
  const [title, setTitle] = useState<string>(TEMPLATES.wisdom.title);
  const [story, setStory] = useState<string>(TEMPLATES.wisdom.story);
  const [character, setCharacter] = useState<string>(TEMPLATES.wisdom.character);
  const [voiceId, setVoiceId] = useState('en-NG-EzinneNeural');
  const [ageStyle, setAgeStyle] = useState('elder');
  const [aspect, setAspect] = useState<'9:16' | '16:9'>('9:16');

  const captions = useMemo(() => {
    const parts = story.split(/(?<=[.!?])\s+/).map((p) => p.trim()).filter(Boolean);
    let t = 0.5;
    return parts.map((text) => { const dur = Math.max(2.2, text.split(/\s+/).length * 0.42); const c = { text, start: Number(t.toFixed(2)), end: Number((t + dur).toFixed(2)) }; t += dur + 0.2; return c; });
  }, [story]);

  const pkg = { format: 'brandavox.storyflow.v1', title, story, voiceId, ageStyle, characterPrompt: character, aspect, captions, motion: 'Image motion with camera movement. Free route does not truly lip sync or talk.', createdWith: 'Zreela Story Flow' };
  const srt = captions.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
  const input = 'w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent';
  const nodes = [
    { icon: ScrollText, name: '1. Story', note: 'Write or paste your story' },
    { icon: Mic, name: '2. Voice', note: 'Real African voice, elder styling available' },
    { icon: ImageIcon, name: '3. Character', note: 'One clear character image prompt' },
    { icon: Film, name: '4. Motion', note: 'Image motion, honest label' },
    { icon: Captions, name: '5. Captions', note: 'Timed from your story' },
    { icon: Download, name: '6. Export', note: 'Package for Strimecut' },
  ];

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
              <button key={id} onClick={() => { setTemplate(id); setTitle(TEMPLATES[id].title); setStory(TEMPLATES[id].story); setCharacter(TEMPLATES[id].character); }} className={`px-3 py-2 rounded-sm font-semibold ${template === id ? 'bg-accent text-white' : 'bg-background text-text-primary border border-border-custom'}`}>{TEMPLATES[id].label}</button>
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
          <p className="text-text-muted leading-relaxed">Honest note: the free route moves the image with camera movement. It does not truly lip sync or talk yet. This planning page charges no credits. Generation in Story Studio uses your existing Zreela credits.</p>
        </section>
      </div>

      <section className="bg-surface border border-border-custom rounded-card p-4 space-y-3">
        <h3 className="font-bold text-sm text-text-primary">Export and continue</h3>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download('zreela-story-flow.json', JSON.stringify(pkg, null, 2), 'application/json')} className="px-4 py-2.5 bg-accent text-white font-semibold rounded-sm">Download Story Flow package</button>
          <button onClick={() => download('captions.srt', srt, 'text/plain')} className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm">Download captions</button>
          <button onClick={() => download('story.txt', `${title}\n\n${story}\n`, 'text/plain')} className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm">Download story</button>
          <Link href="/story" className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Clapperboard className="w-4 h-4" /> Open Story Studio</Link>
          <a href="https://strimecut.brandavox.com/story-flow" className="px-4 py-2.5 bg-background border border-border-custom text-text-primary font-semibold rounded-sm inline-flex items-center gap-2"><Scissors className="w-4 h-4" /> Continue in Strimecut</a>
        </div>
        <p className="text-text-muted">Next step: render in Story Studio, download the package here, then open it in Strimecut Story Flow for the clip plan and fill frame export settings.</p>
      </section>
    </div>
  );
}
