/** Request original comparison passages from FAS. This script never synthesizes audio. */
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const API = 'https://api.freeappstore.online';
const catalogFile = new URL('../web/src/data/catalog.json', import.meta.url);
const setsFile = new URL('../web/src/data/platform-sets.json', import.meta.url);

/** The currently shipped native frontends support these languages, despite broader catalogue labels. */
export const runnableLanguages = { 'kokoro@v1.0': ['en', 'es', 'zh'], 'kokoro@v1.1-zh': ['en', 'zh'], 'melotts@zh_en': ['en', 'zh'] };

export function generationPlan(catalog, sets, entries) {
  const used = new Set();
  return sets.map(set => {
    if (used.has(set.id)) throw new Error(`Duplicate set ${set.id}`);
    used.add(set.id);
    const entry = entries.find(m => m.model === set.model && m.version === set.modelVersion);
    if (!entry || entry.state !== 'approved') throw new Error(`Unavailable model ${set.model}@${set.modelVersion}`);
    if (!runnableLanguages[`${set.model}@${set.modelVersion}`]?.includes(set.language)) throw new Error(`No current native frontend for ${set.id}`);
    if (!entry.languages[set.language]?.includes(set.voice)) throw new Error(`Unsupported voice ${set.id}`);
    if (!Object.values(entry.runtimes).some(r => r.status === 'supported' && (!r.languages || r.languages.includes(set.language)))) throw new Error(`No supported runtime for ${set.id}`);
    const language = catalog.languages.find(l => l.id === set.language);
    const jobs = (language?.samples ?? []).flatMap(sample => (sample.requests ?? []).filter(request => request.modelId === set.modelId).map(request => {
      if (!sample.text?.trim() || sample.text.length > 100000 || !request.key) throw new Error(`Invalid passage ${sample.id}`);
      return { key: request.key, input: { text: sample.text }, priority: 10 };
    }));
    if (!jobs.length) throw new Error(`No passages for ${set.id}`);
    if (new Set(jobs.map(j => j.key)).size !== jobs.length) throw new Error(`Duplicate keys for ${set.id}`);
    return { ...set, jobs };
  });
}

async function authorization(localSession) {
  if (localSession) {
    const config = JSON.parse(await readFile(join(homedir(), '.fas', 'config.json'), 'utf8'));
    if (!config.session?.token) throw new Error('Run fas login first.');
    return config.session.token;
  }
  if (!process.env.ACTIONS_ID_TOKEN_REQUEST_URL || !process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN) throw new Error('Run the GitHub Actions generation workflow, or use --local-session with fas login.');
  const response = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=${encodeURIComponent(API)}`, { headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!response.ok) throw new Error(`OIDC request failed (${response.status})`);
  const body = await response.json();
  if (!body.value) throw new Error('OIDC response omitted its token.');
  return body.value;
}

async function request(token, path, body) {
  const response = await fetch(`${API}/v1/apps/voice-compare/generation/${path}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'voice-compare-community (+https://github.com/freeappstore-online/voice-compare)' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Generation ${path}: HTTP ${response.status} ${await response.text()}`);
  return response.json();
}

async function main() {
  const catalog = JSON.parse(await readFile(catalogFile, 'utf8'));
  const sets = JSON.parse(await readFile(setsFile, 'utf8'));
  const response = await fetch(`${API}/v1/generation/models`, { headers: { 'User-Agent': 'voice-compare-community' }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Model catalogue: HTTP ${response.status}`);
  const { models } = await response.json();
  const plan = generationPlan(catalog, sets, models);
  console.log(`${plan.length} voice/language sets, ${plan.reduce((n, s) => n + s.jobs.length, 0)} generation requests. Each request preserves the passage's exact text.`);
  for (const set of plan) console.log(`${set.id}: ${set.jobs.length} passages · ${set.model} ${set.modelVersion} · ${set.voice} · ${set.communitySet || 'not yet queued'}`);
  if (process.argv.includes('--dry-run')) return;
  const token = await authorization(process.argv.includes('--local-session'));
  const persist = async () => {
    await writeFile(setsFile, `${JSON.stringify(sets, null, 2)}\n`);
    await writeFile(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`);
  };
  for (const item of plan) {
    const set = sets.find(s => s.id === item.id);
    if (!set.communitySet) {
      const result = await request(token, 'sets', { kind: 'tts', model: set.model, modelVersion: set.modelVersion, params: { voice: set.voice, speed: 1 }, language: set.language, formats: ['audio/mp4'], maxBytes: 4_000_000, replicas: 1 });
      if (!result.set?.id) throw new Error(`No set id returned for ${set.id}`);
      set.communitySet = result.set.id;
      await persist(); // Retain a created set even when queueing is interrupted.
    }
    const language = catalog.languages.find(l => l.id === set.language);
    for (const sample of language.samples) for (const reference of sample.requests ?? []) if (reference.modelId === set.modelId) reference.setId = set.communitySet;
    await persist();
    const counts = {};
    for (let offset = 0; offset < item.jobs.length; offset += 500) {
      const result = await request(token, `sets/${encodeURIComponent(set.communitySet)}/jobs`, { jobs: item.jobs.slice(offset, offset + 500) });
      for (const job of result.jobs) counts[job.status] = (counts[job.status] ?? 0) + 1;
    }
    console.log(`${set.id}: ${set.communitySet} · ${JSON.stringify(counts)}. Queued does not mean recorded.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
