import type { Clip } from "./catalog";
export const GENERATION_API = "https://api.freeappstore.online";
export type GenerationRequest = { modelId: string; setId: string; key: string };
export type Manifest = {
  artifacts: { key: string; url: string; jobId?: string; metaUrl?: string }[];
};
export type GenerationResult = {
  request: GenerationRequest;
  status: "ready" | "pending" | "unrequested" | "error";
  clip?: Clip;
};
/** A manifest is evidence of a published artifact. An existing request alone is never audio. */
export function publishedClip(
  request: GenerationRequest,
  manifest: Manifest,
): Clip | undefined {
  const artifact = manifest.artifacts.find((a) => a.key === request.key);
  if (!artifact) return;
  let url: URL;
  try {
    url = new URL(artifact.url, GENERATION_API);
  } catch {
    return;
  }
  if (
    url.origin !== GENERATION_API ||
    !url.pathname.startsWith("/v1/apps/voice-compare/generation/artifacts/")
  )
    return;
  return {
    id: `generated-${request.setId}-${request.key}`,
    modelId: request.modelId,
    url: url.href,
    kind: "platform",
    sourceLabel:
      "Generated through FAS · published recording · review status not checked",
    sourceUrl:
      artifact.metaUrl ||
      `${GENERATION_API}/v1/apps/voice-compare/generation/sets/${request.setId}/manifest`,
  };
}
export function generationResults(
  requests: GenerationRequest[],
  manifests: Record<string, Manifest>,
  failures: Set<string> = new Set(),
): GenerationResult[] {
  return requests.map((request) => {
    if (!request.setId) return { request, status: "unrequested" };
    if (failures.has(request.setId)) return { request, status: "error" };
    const clip =
      manifests[request.setId] &&
      publishedClip(request, manifests[request.setId]);
    return clip
      ? { request, status: "ready", clip }
      : { request, status: "pending" };
  });
}
export type PlatformModel = {
  model: string;
  version: string;
  name: string;
  state: string;
  languages: Record<string, string[]>;
  runtimes: Record<string, { status: string; languages?: string[] }>;
  notes?: string;
  licence?: { spdx: string; source: string };
};
export function supportedLanguages(
  model: PlatformModel,
  runtime: string,
): string[] {
  const runner = model.runtimes[runtime];
  if (model.state !== "approved" || runner?.status !== "supported") return [];
  return Object.keys(model.languages).filter(
    (language) => !runner.languages || runner.languages.includes(language),
  );
}

/** The shipped native runners were audited separately from the advertised catalogue (2026-12-17). */
export function runnableLanguages(
  model: PlatformModel,
  runtime: string,
): string[] {
  const languages = supportedLanguages(model, runtime);
  return model.model === "kokoro" &&
    model.version === "v1.0" &&
    ["desktop", "android", "ios"].includes(runtime)
    ? languages.filter((l) => ["en", "es", "zh"].includes(l))
    : languages;
}
