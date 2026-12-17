import { Card, PageHeader } from "@freeappstore/sdk/ui";
import { catalog } from "./data";
import { PlatformCoverage } from "./PlatformCoverage";
export function Models() {
  return (
    <div className="grid gap-5">
      <div className="sr-only">
        <PageHeader title="Models & sources" />
      </div>
      <p className="text-sm text-muted">
        A listening library of fleet voices and public demos. Coverage varies by
        model and language; this is not a directory of every TTS model.
      </p>
      <PlatformCoverage />
      <div className="grid gap-4 md:grid-cols-2">
        {catalog.models.map((m) => (
          <Card key={m.id}>
            <h2 className="text-lg font-bold">{m.name}</h2>
            <p className="mt-1 text-sm text-accent">
              {[m.version, m.voice].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {m.description}
            </p>
            {m.fleet && m.fleet.length > 0 && (
              <p className="mt-3 text-sm text-muted">
                Used in: {m.fleet.join(", ")}
              </p>
            )}
            {m.license && (
              <p className="mt-3 text-xs text-muted">License: {m.license}</p>
            )}
            <p className="mt-3 text-xs text-muted">
              Library samples:{" "}
              {catalog.languages
                .filter((l) =>
                  l.samples.some((s) =>
                    s.clips.some((c) => c.modelId === m.id),
                  ),
                )
                .map((l) => l.name)
                .join(", ") || "No static recordings; see FAS requests below"}
            </p>
            {catalog.languages.some((l) =>
              l.samples.some((s) =>
                s.requests?.some((r) => r.modelId === m.id),
              ),
            ) && (
              <p className="mt-2 text-xs text-muted">
                FAS challenge requests:{" "}
                {catalog.languages
                  .filter((l) =>
                    l.samples.some((s) =>
                      s.requests?.some((r) => r.modelId === m.id),
                    ),
                  )
                  .map((l) => l.name)
                  .join(", ")}
                . Check Compare for published recordings.
              </p>
            )}
            {m.sourceUrl && (
              <a
                href={m.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline"
              >
                Model / implementation ↗
              </a>
            )}
            {m.modelCardUrl && (
              <a
                href={m.modelCardUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center text-sm font-semibold text-accent underline"
              >
                Model card & license ↗
              </a>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
