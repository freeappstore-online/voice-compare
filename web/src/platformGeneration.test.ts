import { describe, expect, it } from "vitest";
import {
  generationResults,
  publishedClip,
  runnableLanguages,
  supportedLanguages,
  type PlatformModel,
} from "./platformGeneration";
const request = { modelId: "yunxi", setId: "set1", key: "hard-v1-zh" };
const artifact = {
  key: "hard-v1-zh",
  url: "https://api.freeappstore.online/v1/apps/voice-compare/generation/artifacts/job1?v=hash",
};
describe("published platform audio", () => {
  it("does not turn a queued request or another key into a playable recording", () => {
    expect(generationResults([request], {})).toEqual([
      { request, status: "pending" },
    ]);
    expect(
      publishedClip(request, {
        artifacts: [{ ...artifact, key: "other-passage" }],
      }),
    ).toBeUndefined();
  });
  it("distinguishes no request, unknown network status and accepted published audio", () => {
    const empty = { ...request, setId: "" };
    expect(generationResults([empty], {})[0].status).toBe("unrequested");
    expect(generationResults([request], {}, new Set(["set1"]))[0]).toEqual({
      request,
      status: "error",
    });
    const result = generationResults([request], {
      set1: { artifacts: [artifact] },
    })[0];
    expect(result.status).toBe("ready");
    expect(result.clip?.modelId).toBe("yunxi");
    expect(result.clip?.url).toBe(artifact.url);
  });
  it("rejects other-app or unsafe artifact addresses instead of offering play", () => {
    for (const url of [
      "javascript:alert(1)",
      "https://elsewhere.example/sample.mp3",
      "/v1/apps/sayback/generation/artifacts/job1",
    ])
      expect(
        publishedClip(request, { artifacts: [{ ...artifact, url }] }),
      ).toBeUndefined();
  });
});
const model: PlatformModel = {
  model: "kokoro",
  version: "v1.0",
  name: "Kokoro",
  state: "approved",
  languages: {
    en: ["af_heart"],
    es: ["ef_dora"],
    fr: ["ff_siwis"],
    zh: ["zm_yunxi"],
  },
  runtimes: {
    desktop: { status: "supported" },
    web: { status: "supported", languages: ["en"] },
  },
};
describe("generation coverage is not demo availability", () => {
  it("respects English-only browser support and the audited native language restriction", () => {
    expect(supportedLanguages(model, "desktop")).toEqual([
      "en",
      "es",
      "fr",
      "zh",
    ]);
    expect(runnableLanguages(model, "desktop")).toEqual(["en", "es", "zh"]);
    expect(runnableLanguages(model, "web")).toEqual(["en"]);
  });
  it("does not advertise catalogued Piper or disabled models as runnable", () => {
    expect(
      runnableLanguages(
        {
          ...model,
          model: "piper",
          runtimes: { desktop: { status: "unsupported" } },
        },
        "desktop",
      ),
    ).toEqual([]);
    expect(runnableLanguages({ ...model, state: "disabled" }, "web")).toEqual(
      [],
    );
  });
});
