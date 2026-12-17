import {
  GENERATION_API,
  type Manifest,
  type PlatformModel,
} from "./platformGeneration";
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");
export function parseModels(body: unknown): PlatformModel[] {
  if (!object(body) || !Array.isArray(body.models))
    throw Error("Invalid model catalogue");
  return body.models.map((value) => {
    if (
      !object(value) ||
      !["model", "version", "name", "state"].every(
        (k) => typeof value[k] === "string",
      ) ||
      !object(value.languages) ||
      !Object.values(value.languages).every(strings) ||
      !object(value.runtimes) ||
      !Object.values(value.runtimes).every(
        (r) =>
          object(r) &&
          typeof r.status === "string" &&
          (r.languages === undefined || strings(r.languages)),
      ) ||
      (value.notes !== undefined && typeof value.notes !== "string")
    )
      throw Error("Invalid model entry");
    if (
      value.licence !== undefined &&
      (!object(value.licence) ||
        typeof value.licence.spdx !== "string" ||
        typeof value.licence.source !== "string" ||
        !/^https?:\/\//.test(value.licence.source))
    )
      throw Error("Invalid model licence");
    return value as unknown as PlatformModel;
  });
}
export function parseManifest(body: unknown): Manifest {
  if (!object(body) || !Array.isArray(body.artifacts))
    throw Error("Invalid manifest");
  return {
    artifacts: body.artifacts.flatMap((a) =>
      object(a) && typeof a.key === "string" && typeof a.url === "string"
        ? [
            {
              key: a.key,
              url: a.url,
              ...(typeof a.metaUrl === "string" &&
              a.metaUrl.startsWith(
                `${GENERATION_API}/v1/apps/voice-compare/generation/`,
              )
                ? { metaUrl: a.metaUrl }
                : {}),
            },
          ]
        : [],
    ),
  };
}
/** Cache invalidation is scoped to explicitly refreshed sets, not every subsequent request. */
export class ManifestStore {
  private revisions = new Map<string, number>();
  private cache = new Map<string, { at: number; manifest: Manifest }>();
  invalidate(ids: string[]) {
    ids.forEach((id) => {
      this.cache.delete(id);
      this.revisions.set(id, (this.revisions.get(id) ?? 0) + 1);
    });
  }
  async load(id: string, signal: AbortSignal): Promise<Manifest> {
    const revision = this.revisions.get(id) ?? 0;
    const saved = this.cache.get(id);
    if (saved && Date.now() - saved.at < 30000) return saved.manifest;
    const response = await fetch(
      `${GENERATION_API}/v1/apps/voice-compare/generation/sets/${encodeURIComponent(id)}/manifest`,
      { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) },
    );
    if (!response.ok) throw Error("Manifest unavailable");
    const manifest = parseManifest(await response.json());
    // An obsolete response must not repopulate the cache after invalidation/navigation.
    signal.throwIfAborted();
    if (revision === (this.revisions.get(id) ?? 0))
      this.cache.set(id, { at: Date.now(), manifest });
    return manifest;
  }
}
