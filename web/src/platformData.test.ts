import { afterEach, describe, expect, it, vi } from "vitest";
import { ManifestStore, parseManifest, parseModels } from "./platformData";
const model = {
  model: "kokoro",
  version: "v1.0",
  name: "Kokoro",
  state: "approved",
  languages: { en: ["a"] },
  runtimes: { desktop: { status: "supported" } },
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("public platform data", () => {
  it("rejects malformed model fields before rendering", () => {
    for (const bad of [
      null,
      { ...model, languages: { en: null } },
      { ...model, runtimes: { desktop: null } },
      { ...model, notes: {} },
      { ...model, licence: { spdx: "MIT", source: "javascript:alert(1)" } },
    ])
      expect(() => parseModels({ models: [bad] })).toThrow();
    expect(parseModels({ models: [model] })).toEqual([model]);
  });
  it("filters malformed artifacts and untrusted provenance links", () => {
    expect(
      parseManifest({
        artifacts: [
          null,
          { key: "a", url: "/audio", metaUrl: "javascript:alert(1)" },
        ],
      }),
    ).toEqual({ artifacts: [{ key: "a", url: "/audio" }] });
    expect(() => parseManifest(null)).toThrow();
  });
  it("uses the cache again after an explicit refresh and expires it", async () => {
    vi.useFakeTimers();
    const fetch = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ artifacts: [] }) });
    vi.stubGlobal("fetch", fetch);
    const store = new ManifestStore(),
      signal = new AbortController().signal;
    await store.load("set", signal);
    await store.load("set", signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    store.invalidate(["set"]);
    await store.load("set", signal);
    await store.load("set", signal);
    expect(fetch).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(30001);
    await store.load("set", signal);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("does not cache an aborted obsolete response", async () => {
    const controller = new AbortController();
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        controller.abort();
        return { artifacts: [] };
      },
    });
    vi.stubGlobal("fetch", fetch);
    const store = new ManifestStore();
    await expect(store.load("set", controller.signal)).rejects.toThrow();
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ artifacts: [] }),
    });
    await store.load("set", new AbortController().signal);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

it("does not let an older in-flight response undo explicit cache invalidation", async () => {
  let resolve!: (value: unknown) => void;
  const old = { artifacts: [{ key: "old", url: "/old" }] },
    fresh = { artifacts: [{ key: "fresh", url: "/fresh" }] };
  const fetch = vi
    .fn()
    .mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    .mockResolvedValue({ ok: true, json: async () => fresh });
  vi.stubGlobal("fetch", fetch);
  const store = new ManifestStore(),
    signal = new AbortController().signal;
  const pending = store.load("set", signal);
  store.invalidate(["set"]);
  await expect(store.load("set", signal)).resolves.toEqual(fresh);
  resolve({ ok: true, json: async () => old });
  await pending;
  await expect(store.load("set", signal)).resolves.toEqual(fresh);
  expect(fetch).toHaveBeenCalledTimes(2);
});
