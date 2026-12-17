import { Badge, Card } from "@freeappstore/sdk/ui";
import type { Clip, Model } from "./catalog";
import type { Playback } from "./playback";
import { Button } from "./controls";
export function VoiceCard({
  clip,
  model,
  index,
  playback,
  play,
}: {
  clip: Clip;
  model?: Model;
  index: number;
  playback: Playback;
  play: () => void;
}) {
  const current = playback.id === clip.id,
    playing = current && playback.phase === "playing",
    loading = current && playback.phase === "loading",
    paused = current && playback.phase === "paused";
  const label = playing
    ? "Pause"
    : paused
      ? "Resume"
      : loading
        ? "Loading…"
        : "Play sample";
  return (
    <Card
      className={`flex min-w-0 flex-col gap-4 ${playing ? "border-accent" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-muted">
          VOICE {String(index + 1).padStart(2, "0")}
        </span>
        <Badge variant={clip.kind === "reproduced" ? "warning" : "default"}>
          {clip.kind === "reproduced"
            ? "App reproduction"
            : clip.kind === "official"
              ? "Public demo"
              : clip.kind === "platform"
                ? "FAS generated"
                : "Fleet recording"}
        </Badge>
      </div>
      <div>
        <h2 className="text-xl font-bold">{model?.name ?? clip.modelId}</h2>
        <p className="mt-1 text-sm text-muted">
          {[model?.version, model?.voice].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <Button
          onClick={play}
          active={playing}
          disabled={loading}
          label={`${label} ${model?.name ?? clip.modelId} ${model?.voice ?? ""}`}
        >
          {playing ? "Ⅱ" : "▶"} {label}
        </Button>
        <a
          href={clip.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline underline-offset-4"
        >
          Audio file ↗
        </a>
      </div>
      {current && playback.phase === "error" && (
        <p role="alert" className="text-sm text-danger">
          {playback.message}
        </p>
      )}
      <details className="border-t border-line pt-3 text-sm text-muted">
        <summary className="cursor-pointer py-2 font-semibold">
          Sample details
        </summary>
        <p className="my-2">
          {clip.sourceLabel ??
            model?.description ??
            "Published voice recording."}
        </p>
        {(clip.sourceUrl ?? model?.sourceUrl) && (
          <a
            className="inline-flex min-h-11 items-center text-accent underline"
            href={clip.sourceUrl ?? model?.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            Source & provenance ↗
          </a>
        )}
        {model?.modelCardUrl && (
          <a
            href={model.modelCardUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center text-accent underline"
          >
            Model card & license ↗
          </a>
        )}
      </details>
    </Card>
  );
}
