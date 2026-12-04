// Storyboard image assignment
// Location: src/lib/story/storyboard.ts
//
// This module is the single seam between the story pipeline and image
// production. Phase 1 assigns scene visuals through the same mechanism
// the base's Image studio already uses (a curated photo library matched
// to the prompt by keyword, deterministic per prompt), so the full
// pipeline — script → storyboard → timeline → render — works end to end
// today. When the owner provisions a real image-generation route, it
// replaces `imageForPrompt` and nothing else in the pipeline changes.

import type { AspectRatio } from './types';

const LIBRARY: Record<string, string[]> = {
  village: ['1541101767792-f9b2b1c4f127', '1516026672322-bc52d61a55d5'],
  forest: ['1441974231531-c6227db76b6e', '1448375240586-882707db888b'],
  night: ['1419242902214-272b3f66ee7a', '1519681393784-d120267933ba'],
  firefly: ['1508614589041-895b88991e3e'],
  ocean: ['1505118380757-91f5f5632de0', '1439405326854-014607f694d7'],
  river: ['1437482078695-73f5ca6c96e2', '1504893524553-b855bce32c67'],
  market: ['1488459716781-31db52582fe9', '1533900298318-6b8da08a523e'],
  city: ['1477959858617-67f85cf4f1df', '1449824913935-59a10b8d2000'],
  church: ['1438032005730-c779502df39b', '1507692049790-de58290a4334'],
  desert: ['1509316785289-025f5b846b35', '1473580044384-7ba9967e16a0'],
  mountain: ['1464822759023-fed622ff2c3b', '1506905925346-21bda4d32df4'],
  child: ['1503454537195-1dcabb73ffb9', '1472162072942-cd5147eb3902'],
  elder: ['1544005313-94ddf0286df2', '1507003211169-0a1dd7228f2d'],
  animal: ['1546182990-dffeafbe841d', '1534567153574-2b12153a87f0'],
  drum: ['1519892300165-cb5542fb47c7'],
  book: ['1481627834876-b7833e8f5570', '1512820790803-83ca734da794'],
  default: ['1618005182384-a83a8bd57fbe', '1470071459604-3b5ec3a7fe05'],
};

const KEYWORDS: Array<[string, string[]]> = [
  ['village', ['village', 'hut', 'compound', 'hamlet']],
  ['forest', ['forest', 'trees', 'jungle', 'woods', 'tree line']],
  ['night', ['night', 'moon', 'dark', 'midnight', 'stars']],
  ['firefly', ['firefly', 'fireflies', 'glow']],
  ['ocean', ['ocean', 'sea', 'shore', 'beach', 'waves']],
  ['river', ['river', 'stream', 'waterfall', 'lake']],
  ['market', ['market', 'trader', 'stall', 'shop', 'selling']],
  ['city', ['city', 'street', 'town', 'urban']],
  ['church', ['church', 'temple', 'mosque', 'praying', 'worship']],
  ['desert', ['desert', 'sand', 'dunes']],
  ['mountain', ['mountain', 'hill', 'cliff', 'valley']],
  ['child', ['child', 'boy', 'girl', 'children', 'young']],
  ['elder', ['elder', 'old man', 'old woman', 'grandfather', 'grandmother', 'elderly']],
  ['animal', ['animal', 'lion', 'elephant', 'bird', 'goat', 'dog', 'tortoise']],
  ['drum', ['drum', 'music', 'dance', 'festival']],
  ['book', ['book', 'letter', 'scroll', 'reading', 'library']],
];

function hashCode(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function imageForPrompt(prompt: string, aspect: AspectRatio = '16:9'): string {
  const lower = prompt.toLowerCase();
  let category = 'default';
  for (const [name, words] of KEYWORDS) {
    if (words.some((w) => lower.includes(w))) {
      category = name;
      break;
    }
  }
  const pool = LIBRARY[category] ?? LIBRARY.default;
  const photoId = pool[hashCode(prompt) % pool.length];
  const width = aspect === '9:16' || aspect === '4:5' ? 800 : 1200;
  return `https://images.unsplash.com/photo-${photoId}?q=80&w=${width}&auto=format&fit=crop`;
}
