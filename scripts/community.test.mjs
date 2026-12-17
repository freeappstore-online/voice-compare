import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generationPlan } from './community.mjs';

const entry = { model: 'kokoro', version: 'v1.0', state: 'approved', languages: { en: ['af_heart'], fr: ['ff_siwis'] }, runtimes: { desktop: { status: 'supported' } } };
const set = { id: 'test', modelId: 'heart', model: 'kokoro', modelVersion: 'v1.0', voice: 'af_heart', language: 'en' };
const catalog = { languages: [{ id: 'en', samples: [{ id: 'hard', text: 'At 08:05, use code 0907—not 907.', requests: [{ modelId: 'heart', key: 'hard-v1' }] }] }] };

test('generation requests preserve punctuation, leading zeros and exact text', () => {
  const plan = generationPlan(catalog, [set], [entry]);
  assert.equal(plan[0].jobs[0].input.text, catalog.languages[0].samples[0].text);
  assert.equal(plan[0].jobs[0].key, 'hard-v1');
});
test('catalogue-only language support cannot queue an unimplemented native frontend', () => {
  assert.throws(() => generationPlan(catalog, [{ ...set, language: 'fr', voice: 'ff_siwis' }], [entry]), /No current native frontend/);
  assert.throws(() => generationPlan(catalog, [set], [{ ...entry, runtimes: { desktop: { status: 'unsupported' } } }]), /No supported runtime/);
});
test('the real challenge plan has unique keys, translations and stable registered sets', () => {
  const actual = JSON.parse(readFileSync(new URL('../web/src/data/catalog.json', import.meta.url), 'utf8'));
  const sets = JSON.parse(readFileSync(new URL('../web/src/data/platform-sets.json', import.meta.url), 'utf8'));
  const voices = new Map();
  for (const s of sets) {
    const key = `${s.model}@${s.modelVersion}`;
    if (!voices.has(key)) voices.set(key, { model: s.model, version: s.modelVersion, state: 'approved', languages: {}, runtimes: { desktop: { status: 'supported' } } });
    const languages = voices.get(key).languages;
    (languages[s.language] ??= []).push(s.voice);
  }
  const plan = generationPlan(actual, sets, [...voices.values()]);
  assert.equal(plan.length, 12);
  assert.equal(plan.reduce((n, p) => n + p.jobs.length, 0), 46);
  for (const l of actual.languages) for (const s of l.samples.filter(s => s.difficulty === 'challenging')) {
    assert.ok(s.translation.trim() && s.listenFor.length && s.title.trim());
    if (['fr', 'pt', 'ru'].includes(l.id)) assert.deepEqual(s.requests, []);
  }
});
