# Voice Compare

A listening workbench for developers choosing text-to-speech voices. Select a language and passage, read the English translation, and compare the same text across available recordings or your device's voices.

Live: https://voice-compare.freeappstore.online · App ID: `voice-compare`

The library covers 6 languages (Mandarin, English, Spanish, French, Portuguese, Russian). It includes 20 original challenging passages plus the initial 26 passages and 62 recording options. New challenge recordings are requested through FAS and become playable only after publication. Voice configurations include distinct voices and pronunciation frontends, rather than counting as independent model families. The engine families are Kokoro, MeloTTS, eSpeak NG, Matcha-TTS and VITS/Piper. Human recordings are explicitly labelled references.

This is a developer listening tool. Public research, including the [Open TTS Leaderboard](https://huggingface.co/spaces/hf-audio/open_tts_leaderboard), [TTS Arena](https://huggingface.co/spaces/TTS-AGI/TTS-Arena-V2), and [CN-NewsTTS Bench](https://github.com/Jayden-X-L/cn-news-tts-bench), is linked for broader evaluation. The app does not invent scores or imply that every model has been tested in every language.

## Run and deliver

Requires Node 22 and pnpm 10.30.3.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm test
pnpm build
fas check
```

Push `main` to deploy through the standard FAS GitHub Actions workflow. No server or API key is required for listening. External official demos require internet. Device voice availability depends on the OS/browser; a device voice is never labelled as a known underlying model.

The UI lives in separate Compare, Models and Research components, with shared controls and voice cards. `playback.ts` and `deviceSpeech.ts` own media events, cancellation and timeouts; leaving Compare stops playback. Language, passage, speed, recording filter and device voice stay in app state across navigation, including Settings, without automatically restarting audio. These selections reset on a full reload.

`platformData.ts` validates public responses and caches manifests for 30 seconds. Refresh invalidates the requested sets; obsolete requests cannot update the current passage. Tests cover media event races, speech watchdogs, response validation, cache refresh and passage changes during loading. Active playback also guards PWA updates.

## Sample provenance

`web/src/data/catalog.json` is the curated catalogue. Each clip has its original source link and a category: production, official upstream demo, or locally reproduced app worker. Same passage comparisons preserve the original speed and loudness; the common playback-speed control is for listening only. Translation describes the intended source text, not an independently verified audio transcript. Different texts appear as separate passages rather than being presented as a controlled comparison.

`web/public/audio/sources.json` records the originals and checksums of copied fleet recordings. Copies preserve source bytes. `web/src/data/fleet.json` records the dated fleet audit. The English/Chinese Sayback examples use existing published platform recordings. Dialogue includes both accepted platform samples and bundled fallback clips so frontend differences are visible. Model/voice identity alone does not imply equivalent runtime or pronunciation.

The reproduced Chinese Chat clips use its pinned q8 WASM Kokoro v1.1-zh worker, voice `zf_001`, speed 0.9, and custom zhuyin frontend. Reader clips use the bundled eSpeak NG 1.49.1 `zh` worker at rate 165. They were generated for listening examples, not a new scored benchmark. No model weights or inference runtime is shipped in this app.

Kokoro weights are Apache-2.0; MeloTTS is MIT. eSpeak's separately licensed worker is GPL-3.0-or-later and is not distributed here; its [source provenance](https://github.com/freeappstore-online/chinese-reader/tree/main/web/public/voice/espeak-1-49-1) is retained. Hanzi human reference recordings are © 2009 Yue Tan, [CC BY-SA 3.0 US](https://creativecommons.org/licenses/by-sa/3.0/us/). The optional Hanzi Kokoro clips are experimental and had earlier negative native-speaker feedback. Qwen and Fish experiments are not claimed as deployed fleet models.

Official sherpa-onnx and Piper recordings remain remote links with their sample pages and model cards credited. Dataset and model licences are per voice, not inherited from this app's MIT code licence. The selected Piper model cards identify CC0/CC BY data; rainbow sample text and its English translation carry the Wikipedia source links and CC BY-SA notice in catalogue notes. Follow those source licences when redistributing.

To add a recording, add its model metadata and a clip on the matching exact-text passage, with translation, source URL, voice/version and provenance. Use a separate passage if text differs. Validate the audio URL, decode/playback, text alignment, model mapping, licence and responsive layout before publishing.

## Challenging passages and FAS generation

The challenging set is original CC0 text with English translations and listening cues: raw dates/money/percentages/identifiers, contextual readings and polyphones, longer expressive narration, and mixed-script/acronym passages. The exact source text is sent unchanged to every voice; numbers are not rewritten to hide normalization failures. These are listening prompts, not scored benchmarks.

`web/src/data/platform-sets.json` records 12 representative voice/language configurations across all three currently runnable FAS model packages: Kokoro v1.0, Kokoro v1.1-zh and MeloTTS zh_en. There are 46 requests covering English, Spanish and Mandarin. A request is not a recording: Compare reads each set's public manifest and offers Play only for published artifacts, with a manual refresh and visible pending/error states. Publication is not listener review.

The live catalogue is shown under Models. The 2026-12-17 runner audit found that Kokoro v1.0 advertises eight languages but the native generators currently accept only en/es/zh; Spanish pronunciation coverage is incomplete, despite its accepted language tag; the browser generator handles English only. Kokoro v1.1-zh and MeloTTS handle en/zh on native generators. Piper Russian Denis is approved but has no supported runner. French, Portuguese and Russian challenging passages therefore offer device voices; their existing official demos remain available. Qwen, Fish Speech and CosyVoice are not in the current FAS catalogue.

Use **Actions → Generate comparison samples** on main to request work, with an optional read-only dry run. The workflow uses the app's pinned GitHub OIDC identity, persists created set IDs even after partial failure, and redeploys if IDs change. It queues public curated text only. A signed-in owner can also run:

```sh
node scripts/community.mjs --dry-run
node scripts/community.mjs --local-session
```

The second command uses the normal `fas login` session, never prints credentials, and creates platform sets/jobs; it does not run a TTS model. Normal FAS contributor devices render the work. The initial operator run uses FAS Desktop 1.0.9's native generator through the FAS SDK's claim/lease/upload path, with its installed pinned model packages and FFmpeg AAC export. It is scoped to this app's sets; the server independently verifies and publishes each upload. No new audio is committed to this repository.

The initial FAS Desktop 1.0.9 challenge run exposed skipped raw numbers, contractions and out-of-lexicon words. The Spanish language gate accepts jobs, but the native path uses English/Chinese lexicons and can omit much of a Spanish passage. One MeloTTS Mandarin number passage was rejected by platform verification as too short. A published file is not evidence that every input word was spoken. Compare omissions as well as pronunciation; source text and translations describe intended wording, not a verified transcript. The app shows this context beside the challenge text and qualifies Spanish coverage under Models. These findings are specific to the tested native generation path, not a universal ranking of the underlying models. Inputs and platform jobs are preserved unchanged.

Once a key is queued its text is immutable. Changed wording requires a new key/version. Keep unsupported model/language combinations out of the request plan instead of queueing work that no current contributor can perform.
