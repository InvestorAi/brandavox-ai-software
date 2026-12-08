// Niche Finder — Lite (curated library)
// Location: src/lib/story/niches.ts
//
// Phase 1 honesty note: this is a curated library of story niches with
// hook formulas, maintained by hand. It is NOT live trend data — the
// product does not claim real-time YouTube figures, RPM estimates or
// competition scores, because we do not have that data (PRD §6 step 1).
// Live niche data is a Phase 3 item.

export interface Niche {
  slug: string;
  name: string;
  description: string;
  hookFormula: string;
  storyAngles: string[];
  bestFor: string[];
  typicalLength: string;
}

export const NICHES: Niche[] = [
  {
    slug: 'folktales',
    name: 'Folktales & Moral Stories',
    description: 'Traditional-style tales with a lesson carried by the story, not preached at the end.',
    hookFormula: '"There was a [character] who [flaw] — until the day [inciting event]…"',
    storyAngles: ['The greedy chief and the river spirit', 'Why the tortoise carries a cracked shell', 'The drummer who heard the forest speak'],
    bestFor: ['youtube', 'tiktok'],
    typicalLength: '4–8 minutes',
  },
  {
    slug: 'bible-stories',
    name: 'Bible Stories Retold',
    description: 'Familiar scripture narratives retold as scenes with tension, character and place.',
    hookFormula: 'Open inside the moment of crisis, name the stakes, then rewind to how it began.',
    storyAngles: ['The night Jacob wrestled', 'Esther’s one audience with the king', 'The servant girl who pointed Naaman to healing'],
    bestFor: ['youtube', 'reels'],
    typicalLength: '3–6 minutes',
  },
  {
    slug: 'mystery',
    name: 'Mystery & Unsolved Questions',
    description: 'Real puzzles and eerie questions, told with evidence first and speculation clearly labelled.',
    hookFormula: '"In [year], [person/place] vanished — and one detail still makes no sense."',
    storyAngles: ['The ship found sailing with no crew', 'The village that heard music from an empty house', 'The letter that arrived 40 years late'],
    bestFor: ['youtube', 'tiktok'],
    typicalLength: '5–10 minutes',
  },
  {
    slug: 'history',
    name: 'History in Minutes',
    description: 'One event, one kingdom, one turning point — told as a story with people in it, not a date list.',
    hookFormula: 'Start at the moment everything changed, then earn the backstory.',
    storyAngles: ['The empire that ran on gold and salt', 'The queen who out-negotiated an empire', 'The day printing changed who could read'],
    bestFor: ['youtube', 'shorts'],
    typicalLength: '4–8 minutes',
  },
  {
    slug: 'money-lessons',
    name: 'Money & Business Lessons',
    description: 'Business truths carried by a character’s decisions — the market-stall version of an MBA case study.',
    hookFormula: '"He had customers every day — and no money. Here is the leak nobody sees."',
    storyAngles: ['The trader who sold everything and kept nothing', 'Two shops, one street, opposite endings', 'The apprentice who bought freedom in instalments'],
    bestFor: ['youtube', 'reels', 'tiktok'],
    typicalLength: '3–6 minutes',
  },
  {
    slug: 'science-wonders',
    name: 'Science Wonders',
    description: 'One astonishing fact about the world, unfolded scene by scene until it lands.',
    hookFormula: '"Everything you know about [thing] is slightly wrong — here is the stranger truth."',
    storyAngles: ['The animal that lives without ageing', 'The lake that turns animals to stone', 'Why the sky is not blue at sunset the way you think'],
    bestFor: ['youtube', 'shorts', 'tiktok'],
    typicalLength: '2–5 minutes',
  },
  {
    slug: 'life-lessons',
    name: 'Life Lessons & Human Stories',
    description: 'Ordinary people, one hard decision, and what it cost or saved them.',
    hookFormula: 'Open on the decision, freeze it, and ask the viewer what they would do.',
    storyAngles: ['The father who walked so his son could ride', 'The letter never sent', 'The stranger at the gate'],
    bestFor: ['youtube', 'facebook', 'reels'],
    typicalLength: '3–6 minutes',
  },
  {
    slug: 'sports-stories',
    name: 'Sports Stories',
    description: 'Comebacks, rivalries and impossible odds — the match is the setting, the person is the story.',
    hookFormula: '"Ninety minutes from the end of his career, he asked for one more chance."',
    storyAngles: ['The substitute who scored the winner', 'The runner who finished last — on purpose', 'The derby that stopped a war for a day'],
    bestFor: ['youtube', 'tiktok', 'shorts'],
    typicalLength: '3–7 minutes',
  },
];

export interface StoryTemplate {
  slug: string;
  name: string;
  format: string;
  description: string;
  niche: string;
  platform: string;
  seedIdea: string;
  gradient: string;
  // Stock-footage style preview for the landing-page template card
  // (see public/videos/templates/SOURCES.md for source + licence).
  video: string;
}

export const TEMPLATES: StoryTemplate[] = [
  {
    slug: 'folktale-narration',
    name: 'The Folktale',
    format: 'Narrated tale · 16:9',
    description: 'A traditional-style story with a moral carried by the plot — the Netify Movies format.',
    niche: 'folktales',
    platform: 'youtube',
    seedIdea: 'A proud young hunter ignores the oldest rule of the forest, and the forest answers him on the walk home.',
    gradient: 'from-amber-500/40 via-orange-600/20 to-transparent',
    video: '/videos/templates/folktale.mp4',
  },
  {
    slug: 'mystery-countdown',
    name: 'The Open Case',
    format: 'Mystery · 16:9',
    description: 'Evidence first, theories labelled, one detail left unexplained at the end.',
    niche: 'mystery',
    platform: 'youtube',
    seedIdea: 'A lighthouse keeper’s log ends mid-sentence on a calm night — and the light was found still burning.',
    gradient: 'from-indigo-500/40 via-blue-700/20 to-transparent',
    video: '/videos/templates/open-case.mp4',
  },
  {
    slug: 'history-turning-point',
    name: 'The Turning Point',
    format: 'History · 16:9',
    description: 'One event told through the people standing inside it.',
    niche: 'history',
    platform: 'youtube',
    seedIdea: 'The night a small river town became the centre of an empire’s gold trade.',
    gradient: 'from-yellow-500/30 via-amber-700/20 to-transparent',
    video: '/videos/templates/turning-point.mp4',
  },
  {
    slug: 'market-lesson',
    name: 'The Market Lesson',
    format: 'Business story · 9:16',
    description: 'A trader, a leak in the business, and the fix — told as a story, not a lecture.',
    niche: 'money-lessons',
    platform: 'reels',
    seedIdea: 'A food seller with a queue every morning discovers why the money never stays.',
    gradient: 'from-emerald-500/40 via-teal-700/20 to-transparent',
    video: '/videos/templates/market-lesson.mp4',
  },
  {
    slug: 'sixty-second-wonder',
    name: 'The 60-Second Wonder',
    format: 'Science Short · 9:16',
    description: 'One astonishing fact, three scenes, no wasted second.',
    niche: 'science-wonders',
    platform: 'shorts',
    seedIdea: 'There is a lake that can turn a bird to stone — here is what is actually in the water.',
    gradient: 'from-cyan-500/40 via-sky-700/20 to-transparent',
    video: '/videos/templates/sixty-second-wonder.mp4',
  },
  {
    slug: 'the-decision',
    name: 'The Decision',
    format: 'Human story · 16:9',
    description: 'Freeze the hardest moment, then tell how a person got there and what they chose.',
    niche: 'life-lessons',
    platform: 'youtube',
    seedIdea: 'At the gate of the city, an old man must choose between the son who left and the stranger who stayed.',
    gradient: 'from-rose-500/40 via-red-700/20 to-transparent',
    video: '/videos/templates/the-decision.mp4',
  },
];
