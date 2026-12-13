// Unit tests for the public developer API's pure logic.
// Run: npm run test:api   (Node type-stripping imports the TS core)
import assert from 'node:assert/strict';
import {
  API_PLAN_LIMITS,
  API_SCOPES,
  apiLimitsForPlan,
  hasScope,
  keyDisplayPrefix,
  looksLikeApiKey,
  normaliseScopes,
  publicStory,
  secondsToNextMonth,
} from '../src/lib/api/public-core.ts';

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };

check('scopes are the seven documented scopes', () => {
  assert.deepEqual([...API_SCOPES], [
    'stories:read', 'stories:write', 'images:generate', 'voice:generate',
    'renders:write', 'translations:write', 'credits:read',
  ]);
});

check('normaliseScopes keeps known scopes, drops junk, defaults to all', () => {
  assert.deepEqual(normaliseScopes(['stories:read', 'bogus', 'stories:read']), ['stories:read']);
  assert.deepEqual(normaliseScopes([]), [...API_SCOPES]);
  assert.deepEqual(normaliseScopes(undefined), [...API_SCOPES]);
  assert.deepEqual(normaliseScopes(['nope']), [...API_SCOPES]);
});

check('hasScope', () => {
  assert.equal(hasScope(['stories:read'], 'stories:read'), true);
  assert.equal(hasScope(['stories:read'], 'stories:write'), false);
  assert.equal(hasScope(null, 'stories:read'), false);
});

check('key format validation', () => {
  assert.equal(looksLikeApiKey('zr_live_' + 'a'.repeat(48)), true);
  assert.equal(looksLikeApiKey('bv_live_' + '0123456789abcdef'.repeat(3)), true);
  assert.equal(looksLikeApiKey('zr_live_short'), false);
  assert.equal(looksLikeApiKey('sk-whatever'), false);
  assert.equal(looksLikeApiKey(''), false);
  assert.equal(looksLikeApiKey(null), false);
  assert.equal(keyDisplayPrefix('zr_live_abcd1234'), 'zr_live_abcd');
});

check('plan limits rise with the ladder and fall back to free', () => {
  const order = ['free', 'starter', 'creator', 'studio', 'agency'];
  for (let i = 1; i < order.length; i += 1) {
    assert.ok(API_PLAN_LIMITS[order[i]].requestsPerMinute > API_PLAN_LIMITS[order[i - 1]].requestsPerMinute);
    assert.ok(API_PLAN_LIMITS[order[i]].requestsPerMonth > API_PLAN_LIMITS[order[i - 1]].requestsPerMonth);
    assert.ok(API_PLAN_LIMITS[order[i]].maxKeys >= API_PLAN_LIMITS[order[i - 1]].maxKeys);
  }
  assert.deepEqual(apiLimitsForPlan('unknown-plan'), API_PLAN_LIMITS.free);
  assert.equal(API_PLAN_LIMITS.free.maxKeys, 2);
});

check('publicStory strips internals', () => {
  const story = {
    id: 'story-1', organization_id: 'org-secret', title: 'T', idea: 'i', niche: 'n',
    platform: 'youtube', aspectRatio: '16:9', status: 'exported', hook: 'h', logline: 'l',
    scenes: [{ sceneNumber: 1, visual: 'v', imageUrl: 'https://x/y.jpg', imageSource: 'ai' }],
    music: 'm', cta: 'c', editingDirections: 'e', voiceId: null,
    renderJob: { state: 'done', requestedAt: 'r', finishedAt: 'f', error: 'tool output', charged: true, watermark: false },
    renderedFile: 'storage:bucket/path.mp4',
    created_at: 'c', updated_at: 'u',
  };
  const pub = publicStory(story);
  assert.equal('organization_id' in pub, false);
  assert.equal('renderedFile' in pub, false);
  assert.equal(pub.hasVideo, true);
  assert.equal('imageSource' in pub.scenes[0], false);
  assert.equal(pub.scenes[0].imageUrl, 'https://x/y.jpg');
  assert.deepEqual(Object.keys(pub.render).sort(), ['finishedAt', 'requestedAt', 'startedAt', 'state']);
});

check('secondsToNextMonth', () => {
  const s = secondsToNextMonth(new Date('2026-12-13T00:00:00Z'));
  assert.equal(s, 19 * 24 * 3600);
  assert.ok(secondsToNextMonth(new Date('2026-12-31T23:59:59Z')) >= 1);
});

console.log(`\n${passed} public API tests passed`);
