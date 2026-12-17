import { parseModels } from "./platformData";
import { useEffect, useState } from "react";
import { Badge, Card } from "@freeappstore/sdk/ui";
import {
  GENERATION_API,
  runnableLanguages,
  type PlatformModel,
} from "./platformGeneration";
export function PlatformCoverage() {
  const [models, setModels] = useState<PlatformModel[]>([]),
    [state, setState] = useState("loading"),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    void fetch(`${GENERATION_API}/v1/generation/models`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const b = await r.json();
        const models = parseModels(b);
        if (!controller.signal.aborted) {
          setModels(models);
          setState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [revision]);
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-bold">What FAS can generate</h2>
      <p className="text-sm text-muted">
        The live platform catalogue is separate from the public demos below. FAS
        does not provide every TTS model. A supported runner must have the
        requested model installed and be contributing before new recordings
        appear.
      </p>
      <p className="text-sm text-muted">
        Runner audit, 17 December 2026: Kokoro v1.0 advertises eight catalogue
        languages, but the current native runners accept English, Spanish and
        Mandarin. Spanish pronunciation coverage is incomplete; accepting a job
        does not establish usable speech. Other catalogue languages need runner
        work. Browser generation is English-only; browser device voices are a
        separate listening option.
      </p>
      {state === "loading" && (
        <p role="status" className="text-sm text-muted">
          Checking platform models…
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          The live catalogue could not load. Existing listening samples still
          work.
        </p>
      )}
      <button
        type="button"
        disabled={state === "loading"}
        onClick={() => setRevision((v) => v + 1)}
        className="min-h-11 justify-self-start rounded-xl border border-line-strong px-4 text-sm font-semibold disabled:opacity-50"
      >
        Refresh platform models
      </button>
      <div className="grid gap-4 md:grid-cols-2">
        {models.map((m) => {
          const supported = Object.keys(m.runtimes).filter(
            (r) => runnableLanguages(m, r).length,
          );
          return (
            <Card key={m.model + "@" + m.version}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold">{m.name}</h3>
                <Badge variant={supported.length ? "default" : "warning"}>
                  {supported.length
                    ? m.model === "kokoro" && m.version === "v1.0"
                      ? "Runner available · language limits"
                      : "Generation supported"
                    : "No supported runner"}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted">
                {new Set(Object.values(m.languages).flat()).size} voices ·
                catalogue languages: {Object.keys(m.languages).join(", ")}
              </p>
              <ul className="mt-3 grid gap-1 text-sm">
                {Object.keys(m.runtimes).map((r) => (
                  <li key={r}>
                    {r}:{" "}
                    {runnableLanguages(m, r)
                      .map((l) =>
                        l === "es" &&
                        m.model === "kokoro" &&
                        m.version === "v1.0"
                          ? "es (incomplete pronunciation)"
                          : l,
                      )
                      .join(", ") || "unavailable"}
                  </li>
                ))}
              </ul>
              {m.notes && <p className="mt-3 text-sm text-muted">{m.notes}</p>}
              {m.licence && (
                <a
                  href={m.licence.source}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center text-sm text-accent underline"
                >
                  {m.licence.spdx} · model source ↗
                </a>
              )}
            </Card>
          );
        })}
      </div>
      <p className="text-sm text-muted">
        The FAS Desktop 1.0.9 challenge run exposed skipped raw numbers,
        contractions and out-of-lexicon words. Spanish requests can be accepted
        while much of the input is omitted. One MeloTTS Mandarin number passage
        was rejected as too short. These findings concern this generation path,
        not every implementation of these models.
      </p>
      <p className="text-xs text-muted">
        Language lists describe catalogue support, not a promise that a
        contributor device is running. Unsupported entries are not usable for
        new generation.
      </p>
      <h2 className="mt-4 text-xl font-bold">Listening library voices</h2>
    </section>
  );
}
