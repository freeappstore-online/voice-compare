import { afterEach, describe, expect, it, vi } from "vitest";
import { DeviceSpeech, type SpeechState } from "./deviceSpeech";
function setup() {
  let state: SpeechState = { phase: "idle" };
  const utterances: SpeechSynthesisUtterance[] = [];
  const synthesis = {
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    speak: vi.fn(),
  } as unknown as SpeechSynthesis;
  const speech = new DeviceSpeech(
    synthesis,
    (s) => (state = s),
    () => {
      const u = {} as SpeechSynthesisUtterance;
      utterances.push(u);
      return u;
    },
  );
  const voice = { lang: "en-US" } as SpeechSynthesisVoice;
  return {
    speech,
    synthesis,
    utterances,
    state: () => state,
    toggle: () => speech.toggle("hello", voice, 1),
  };
}
afterEach(() => vi.useRealTimers());
describe("device speech lifecycle", () => {
  it("rearms the completion watchdog after pause and resume", () => {
    vi.useFakeTimers();
    const s = setup();
    s.toggle();
    s.utterances[0].onstart?.({} as SpeechSynthesisEvent);
    s.toggle();
    vi.advanceTimersByTime(60000);
    expect(s.state().phase).toBe("paused");
    s.toggle();
    vi.advanceTimersByTime(30001);
    expect(s.state().phase).toBe("idle");
    expect(s.state().error).toContain("could not");
  });
  it("ignores events from cancelled utterances", () => {
    const s = setup();
    s.toggle();
    const old = s.utterances[0];
    s.speech.stop();
    s.toggle();
    old.onerror?.({} as SpeechSynthesisErrorEvent);
    old.onend?.({} as SpeechSynthesisEvent);
    expect(s.state().phase).toBe("playing");
    s.speech.stop();
  });
  it("retains the utterance until completion and clears stale errors", () => {
    const s = setup();
    s.toggle();
    s.utterances[0].onerror?.({} as SpeechSynthesisErrorEvent);
    expect(s.state().error).toBeTruthy();
    s.toggle();
    expect(s.state().error).toBeUndefined();
    s.utterances[1].onend?.({} as SpeechSynthesisEvent);
    expect(s.state().phase).toBe("idle");
  });
  it("reports synchronous provider failures", () => {
    const s = setup();
    vi.mocked(s.synthesis.speak).mockImplementation(() => {
      throw Error("unavailable");
    });
    s.toggle();
    expect(s.state().error).toBeTruthy();
  });
});

it("does not overwrite terminal events delivered synchronously during resume", () => {
  vi.useFakeTimers();
  const s = setup();
  s.toggle();
  s.toggle();
  vi.mocked(s.synthesis.resume).mockImplementation(() => {
    s.utterances[0].onend?.({} as SpeechSynthesisEvent);
  });
  s.toggle();
  expect(s.state().phase).toBe("idle");
  vi.advanceTimersByTime(40000);
  expect(s.state().error).toBeUndefined();
  vi.useRealTimers();
});
it("reports pause and resume provider exceptions", () => {
  for (const method of ["pause", "resume"] as const) {
    const s = setup();
    s.toggle();
    if (method === "resume") s.toggle();
    vi.mocked(s.synthesis[method]).mockImplementation(() => {
      throw Error("provider failure");
    });
    s.toggle();
    expect(s.state().phase).toBe("idle");
    expect(s.state().error).toBeTruthy();
  }
});
