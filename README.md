# Voice Compare

A listening workbench for developers choosing text-to-speech voices. Select a language and passage, read the English translation, and compare the same text across available recordings or your device's voices.

Live: https://voice-compare.freeappstore.online · App ID: `voice-compare`

The initial library has 6 languages (Mandarin, English, Spanish, French, Portuguese, Russian), 26 passages and 62 recording options across 27 voice configurations. Voice configurations include distinct voices and pronunciation frontends; they are not 27 independent model families. The engine families are Kokoro, MeloTTS, eSpeak NG, Matcha-TTS and VITS/Piper. Human recordings are explicitly labelled references.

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

## Sample provenance

`web/src/data/catalog.json` is the curated catalogue. Each clip has its original source link and a category: production, official upstream demo, or locally reproduced app worker. Same passage comparisons preserve the original speed and loudness; the common playback-speed control is for listening only. Translation describes the intended source text, not an independently verified audio transcript. Different texts appear as separate passages rather than being presented as a controlled comparison.

`web/public/audio/sources.json` records the originals and checksums of copied fleet recordings. Copies preserve source bytes. `web/src/data/fleet.json` records the dated fleet audit. The English/Chinese Sayback examples use existing published platform recordings. Dialogue includes both accepted platform samples and bundled fallback clips so frontend differences are visible. Model/voice identity alone does not imply equivalent runtime or pronunciation.

The reproduced Chinese Chat clips use its pinned q8 WASM Kokoro v1.1-zh worker, voice `zf_001`, speed 0.9, and custom zhuyin frontend. Reader clips use the bundled eSpeak NG 1.49.1 `zh` worker at rate 165. They were generated for listening examples, not a new scored benchmark. No model weights or inference runtime is shipped in this app.

Kokoro weights are Apache-2.0; MeloTTS is MIT. eSpeak's separately licensed worker is GPL-3.0-or-later and is not distributed here; its [source provenance](https://github.com/freeappstore-online/chinese-reader/tree/main/web/public/voice/espeak-1-49-1) is retained. Hanzi human reference recordings are © 2009 Yue Tan, [CC BY-SA 3.0 US](https://creativecommons.org/licenses/by-sa/3.0/us/). The optional Hanzi Kokoro clips are experimental and had earlier negative native-speaker feedback. Qwen and Fish experiments are not claimed as deployed fleet models.

Official sherpa-onnx and Piper recordings remain remote links with their sample pages and model cards credited. Dataset and model licences are per voice, not inherited from this app's MIT code licence. The selected Piper model cards identify CC0/CC BY data; rainbow sample text and its English translation carry the Wikipedia source links and CC BY-SA notice in catalogue notes. Follow those source licences when redistributing.

To add a recording, add its model metadata and a clip on the matching exact-text passage, with translation, source URL, voice/version and provenance. Use a separate passage if text differs. Validate the audio URL, decode/playback, text alignment, model mapping, licence and responsive layout before publishing.
