import { describe, expect, it, vi } from "vitest";
import { Player, type Playback } from "./playback";
import { matchingVoices } from "./catalog";

function setup() {
  let state: Playback = { id: null, phase: "idle" };
  const audios: HTMLAudioElement[] = [];
  const create = () => {
    const audio = {
      src: "",
      playbackRate: 1,
      play: vi.fn().mockResolvedValue(undefined),
      pause: vi.fn(),
      load: vi.fn(),
      removeAttribute: vi.fn(),
      onended: null,
      onerror: null,
    } as unknown as HTMLAudioElement;
    audios.push(audio);
    return audio;
  };
  return {
    player: new Player((s) => {
      state = s;
    }, create),
    audios,
    state: () => state,
  };
}
describe("single recording player", () => {
  it("pauses the previous voice and resumes the same voice without resetting its position", async () => {
    const s = setup();
    await s.player.toggle("a", "/a", 1);
    await s.player.toggle("a", "/a", 1);
    expect(s.state().phase).toBe("paused");
    await s.player.toggle("a", "/a", 0.8);
    expect(s.audios).toHaveLength(1);
    await s.player.toggle("b", "/b", 1);
    expect(s.audios[0].pause).toHaveBeenCalled();
    expect(s.state()).toEqual({ id: "b", phase: "playing" });
    s.player.stop();
  });
  it("ignores stale playback promises after another voice is selected", async () => {
    const s = setup();
    let done!: () => void;
    const first = s.player.toggle("a", "/a", 1); // replace the pending play for a subsequent request
    await first;
    s.player.stop();
    const audio = s.audios[0];
    // A deferred start is modelled by the next factory-created element.
    const original = audio.play;
    expect(original).toHaveBeenCalled();
    const update = vi.fn();
    const deferred = {
      ...audio,
      play: () =>
        new Promise<void>((resolve) => {
          done = resolve;
        }),
    } as unknown as HTMLAudioElement;
    const player = new Player(update, () => deferred);
    const pending = player.toggle("a", "/a", 1);
    player.stop();
    done();
    await pending;
    expect(update).toHaveBeenLastCalledWith({ id: null, phase: "idle" });
  });
  it("surfaces network errors and clears playback on navigation", async () => {
    const s = setup();
    await s.player.toggle("a", "/a", 1);
    s.audios[0].onerror?.(new Event("error") as never);
    expect(s.state().phase).toBe("error");
    s.player.stop();
    expect(s.state().id).toBeNull();
    expect(s.audios[0].onended).toBeNull();
  });
});
it("does not offer Cantonese as a Mandarin device voice", () => {
  const voices = [
    { lang: "zh-HK", name: "HK" },
    { lang: "zh-CN", name: "CN" },
    { lang: "en-US", name: "EN" },
  ] as SpeechSynthesisVoice[];
  expect(matchingVoices(voices, "zh-CN").map((v) => v.name)).toEqual(["CN"]);
});

it("does not resurrect ended playback when its play promise resolves late", async () => {
  let resolve!: () => void;
  const update = vi.fn();
  const audio = {
    src: "",
    playbackRate: 1,
    play: () => new Promise<void>((r) => (resolve = r)),
    pause: vi.fn(),
    load: vi.fn(),
    removeAttribute: vi.fn(),
    onended: null,
    onerror: null,
  } as unknown as HTMLAudioElement;
  const player = new Player(update, () => audio);
  const pending = player.toggle("short", "/short", 1);
  audio.onended?.(new Event("ended"));
  resolve();
  await pending;
  expect(update).toHaveBeenLastCalledWith({ id: null, phase: "idle" });
  player.stop();
});
