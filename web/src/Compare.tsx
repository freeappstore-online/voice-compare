import { VoiceCard } from "./VoiceCard";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Badge, Card, PageHeader, useOnline } from "@freeappstore/sdk/ui";
import { catalog } from "./data";
import { matchingVoices } from "./catalog";
import { Player, type Playback } from "./playback";
import { usePlatformGeneration } from "./usePlatformGeneration";
import { Button, Field, fieldClass } from "./controls";
import { DeviceSpeech } from "./deviceSpeech";
import { pwa } from "./pwa";
export type ComparePreferences = {
  rate: number;
  filter: string;
  voiceId: string;
};
export function Compare({
  languageId,
  sampleId,
  setLanguageId,
  setSampleId,
  preferences,
  setPreferences,
}: {
  preferences: ComparePreferences;
  setPreferences: Dispatch<SetStateAction<ComparePreferences>>;
  languageId: string;
  sampleId: string;
  setLanguageId: (id: string) => void;
  setSampleId: (id: string) => void;
}) {
  const language =
    catalog.languages.find((l) => l.id === languageId) ?? catalog.languages[0];
  const sample =
    language?.samples.find((s) => s.id === sampleId) ??
    language?.samples.find((s) => s.difficulty === "challenging") ??
    language?.samples[0];
  const generated = usePlatformGeneration(sample?.requests);
  const availableClips = [
    ...(sample?.clips ?? []),
    ...generated.results.flatMap((r) => (r.clip ? [r.clip] : [])),
  ];
  const waiting = generated.results.filter((r) => r.status !== "ready");
  const { rate, filter, voiceId } = preferences;
  const setRate = (rate: number) => setPreferences((p) => ({ ...p, rate }));
  const setFilter = (filter: string) =>
    setPreferences((p) => ({ ...p, filter }));
  const setVoiceId = (voiceId: string) =>
    setPreferences((p) => ({ ...p, voiceId }));
  const [playback, setPlayback] = useState<Playback>({
    id: null,
    phase: "idle",
  });
  const [speech, setSpeech] = useState<"idle" | "playing" | "paused">("idle");
  const [speechError, setSpeechError] = useState("");
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechSupported] = useState(
    () => typeof speechSynthesis !== "undefined",
  );
  const speechController = useRef<DeviceSpeech | null>(null);
  if (speechSupported && !speechController.current)
    speechController.current = new DeviceSpeech(speechSynthesis, (state) => {
      setSpeech(state.phase);
      setSpeechError(state.error ?? "");
    });
  const player = useRef<Player | null>(null);
  if (!player.current) player.current = new Player(setPlayback);
  const online = useOnline(),
    voices = language ? matchingVoices(allVoices, language.locale) : [];
  const voice = voices.find((v) => v.voiceURI === voiceId) ?? voices[0];
  const stopSpeech = () => speechController.current?.stop();
  const stop = () => {
    player.current?.stop();
    stopSpeech();
    setSpeechError("");
  };
  useEffect(() => {
    if (!speechSupported) return;
    const refresh = () => setAllVoices(speechSynthesis.getVoices());
    refresh();
    speechSynthesis.addEventListener("voiceschanged", refresh);
    return () => speechSynthesis.removeEventListener("voiceschanged", refresh);
  }, [speechSupported]);
  useEffect(() => {
    stop();
    return () => {
      player.current?.stop();
      speechController.current?.stop();
    };
  }, [language?.id, sample?.id]);
  useEffect(() => {
    player.current?.speed(rate);
  }, [rate]);
  useEffect(
    () =>
      pwa.addBusyGuard(
        () =>
          playback.phase === "loading" ||
          playback.phase === "playing" ||
          speech === "playing" ||
          speech === "paused",
      ),
    [playback.phase, speech],
  );
  function speak() {
    player.current?.stop();
    if (voice && sample)
      speechController.current?.toggle(sample.text, voice, rate);
  }
  if (!language || !sample)
    return (
      <PageHeader
        title="No samples available"
        description="The sample catalog is empty. Please try again later."
      />
    );
  const models = catalog.models.filter(
    (m) =>
      availableClips.some((c) => c.modelId === m.id) ||
      sample.requests?.some((r) => r.modelId === m.id),
  );
  const clips = availableClips.filter(
    (c) => filter === "all" || c.modelId === filter,
  );
  return (
    <div className="grid gap-5">
      <div className="sr-only">
        <PageHeader title="Compare voices" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_1fr]">
        <Field label="Language">
          <select
            className={fieldClass}
            value={language.id}
            onChange={(e) => {
              setLanguageId(e.target.value);
              setSampleId("");
              setFilter("all");
            }}
          >
            {catalog.languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Passage">
          <select
            className={fieldClass}
            value={sample.id}
            onChange={(e) => {
              setSampleId(e.target.value);
              setFilter("all");
            }}
          >
            {language.samples.map((s, i) => (
              <option key={s.id} value={s.id}>
                {s.difficulty === "challenging" ? "Challenging · " : ""}
                {s.title || `${i + 1}. ${s.translation || s.text}`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Playback speed">
          <select
            className={fieldClass}
            value={rate}
            onChange={(e) => {
              stopSpeech();
              setRate(Number(e.target.value));
            }}
          >
            {[0.75, 0.9, 1, 1.1, 1.25].map((r) => (
              <option key={r} value={r}>
                {r === 1 ? "Original speed" : `${r}×`}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Card className="bg-accent-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-widest text-accent-deep">
            Listen to the same passage
          </span>
          <div className="flex flex-wrap gap-2">
            {sample.difficulty === "challenging" && (
              <Badge variant="warning">Challenging</Badge>
            )}
            <Badge>
              {generated.loading
                ? "Checking recordings"
                : `${availableClips.length} recordings ready`}
            </Badge>
          </div>
        </div>
        {sample.title && (
          <h2 className="mt-4 text-lg font-bold text-ink">{sample.title}</h2>
        )}
        <p
          lang={language.locale}
          dir="auto"
          className="my-4 text-2xl font-semibold leading-relaxed text-ink sm:text-3xl"
        >
          {sample.text}
        </p>
        {sample.pinyin && (
          <p className="mb-3 text-sm leading-relaxed text-muted">
            {sample.pinyin}
          </p>
        )}
        {sample.translation !== sample.text && (
          <p className="text-base leading-relaxed text-ink">
            {sample.translation}
          </p>
        )}
        {sample.difficulty === "challenging" && (
          <p className="mt-3 text-sm font-semibold text-ink">
            Raw input is intentional. Text and translations show the intended
            wording, not a verified transcript. Current FAS native frontends may
            omit words or numbers; compare missing content too.
          </p>
        )}
        {sample.difficulty === "challenging" &&
          language.id === "es" &&
          !!sample.requests?.length && (
            <p className="mt-2 text-sm text-muted">
              Spanish requests are accepted, but current native pronunciation
              coverage is incomplete.
            </p>
          )}
        {sample.listenFor && sample.listenFor.length > 0 && (
          <div className="mt-4 text-sm">
            <p className="font-bold text-ink">Listen for</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-muted">
              {sample.listenFor.map((cue) => (
                <li key={cue}>{cue}</li>
              ))}
            </ul>
          </div>
        )}
        {sample.notes && (
          <p className="mt-3 text-sm text-muted">{sample.notes}</p>
        )}
        {sample.sourceUrl && (
          <a
            href={sample.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline"
          >
            Original text & attribution ↗
          </a>
        )}
      </Card>
      {!!sample.requests?.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3">
          <p role="status" className="text-sm text-muted">
            {generated.loading
              ? "Checking FAS recordings…"
              : `${generated.results.filter((r) => r.status === "ready").length} of ${sample.requests.length} FAS recordings published. Requests wait for a contributing device; publication does not imply listener review.`}
          </p>
          <Button
            onClick={() => {
              stop();
              generated.refresh();
            }}
            disabled={generated.loading}
          >
            Refresh recordings
          </Button>
        </div>
      )}
      {sample.difficulty === "challenging" && !sample.requests?.length && (
        <p className="rounded-xl border border-line bg-panel p-3 text-sm text-muted">
          FAS generation is not currently supported for this language. Try the
          passage with an installed device voice. Existing public demos remain
          available in the Passage list.
        </p>
      )}
      {!online && (
        <p
          role="status"
          className="rounded-xl border border-line bg-panel p-3 text-sm text-muted"
        >
          You’re offline. Downloaded samples may play; remote recordings need a
          connection. Installed device voices may still work.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted">
          Play a voice, then another to compare. Starting one stops the other.
        </p>
        <div className="w-full sm:w-64">
          <Field label="Show recordings">
            <select
              className={fieldClass}
              value={filter}
              onChange={(e) => {
                stop();
                setFilter(e.target.value);
              }}
            >
              <option value="all">All voices</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.voice ?? ""}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
        {clips.map((clip, index) => {
          const model = catalog.models.find((m) => m.id === clip.modelId);
          return (
            <VoiceCard
              key={clip.id}
              clip={clip}
              model={model}
              index={index}
              playback={playback}
              play={() => {
                stopSpeech();
                setSpeechError("");
                void player.current?.toggle(clip.id, clip.url, rate);
              }}
            />
          );
        })}
        {waiting
          .filter((r) => filter === "all" || r.request.modelId === filter)
          .map((r) => {
            const model = catalog.models.find(
              (m) => m.id === r.request.modelId,
            );
            return (
              <Card key={r.request.modelId} className="flex flex-col gap-3">
                <Badge variant="warning">
                  {generated.loading
                    ? "Checking recording"
                    : r.status === "error"
                      ? "Status unavailable"
                      : r.status === "unrequested"
                        ? "Not requested yet"
                        : "Waiting for recording"}
                </Badge>
                <h2 className="text-xl font-bold">
                  {model?.name ?? r.request.modelId}
                </h2>
                <p className="text-sm text-muted">
                  {[model?.version, model?.voice].filter(Boolean).join(" · ")}
                </p>
                <p className="text-sm text-muted">
                  {r.status === "error"
                    ? "The public manifest could not be checked. Refresh to try again."
                    : r.status === "unrequested"
                      ? "This passage has not been submitted to FAS yet."
                      : generated.loading
                        ? "Checking whether FAS has published this recording."
                        : "No published audio is available for this voice and passage yet. A request is not a recording."}
                </p>
                <Button disabled onClick={() => {}}>
                  Recording unavailable
                </Button>
              </Card>
            );
          })}
        <Card className="flex flex-col gap-4 border-dashed">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              On your device
            </p>
            <h2 className="mt-2 text-lg font-bold">Browser voice</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Compare your installed voice with the recordings.
            </p>
          </div>
          {voices.length > 0 ? (
            <Field label="Installed voice">
              <select
                className={fieldClass}
                value={voice?.voiceURI ?? ""}
                onChange={(e) => {
                  stopSpeech();
                  setVoiceId(e.target.value);
                  setSpeechError("");
                }}
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} · {v.lang}
                    {v.localService ? " · local" : " · online"}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="text-sm text-muted">
              {speechSupported
                ? "No matching voice is currently available. Install a voice for this language in your device’s speech settings."
                : "This browser does not support device speech."}
            </p>
          )}
          {voice && !voice.localService && (
            <p className="text-xs text-muted">
              This voice may send the passage to your device’s speech provider.
            </p>
          )}
          <div className="mt-auto">
            <Button
              onClick={speak}
              disabled={!voice}
              active={speech === "playing"}
              label={`${speech === "playing" ? "Pause" : speech === "paused" ? "Resume" : "Play"} browser voice`}
            >
              {speech === "playing"
                ? "Ⅱ Pause"
                : speech === "paused"
                  ? "▶ Resume"
                  : "▶ Play device voice"}
            </Button>
          </div>
          {speechError && (
            <p role="alert" className="text-sm text-danger">
              {speechError}
            </p>
          )}
        </Card>
      </div>
      <p className="text-xs leading-relaxed text-muted">
        Fleet voices and public demos · Catalog checked {catalog.updatedAt}.
        Recordings retain their original pacing and volume. These samples
        support your own listening comparison; they are not a quality ranking.
      </p>
    </div>
  );
}
