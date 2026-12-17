export type Playback = {
  id: string | null;
  phase: "idle" | "loading" | "playing" | "paused" | "error";
  message?: string;
};

/** A single player, with request ownership so an old play promise cannot replace new UI state. */
export class Player {
  private audio: HTMLAudioElement | null = null;
  private generation = 0;
  private current: Playback = { id: null, phase: "idle" };
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private update: (state: Playback) => void,
    private create = () => new Audio(),
  ) {}
  private emit(state: Playback) {
    this.current = state;
    this.update(state);
  }
  stop() {
    ++this.generation;
    clearTimeout(this.timer);
    if (this.audio) {
      this.audio.onended = this.audio.onerror = null;
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
    }
    this.audio = null;
    this.emit({ id: null, phase: "idle" });
  }
  speed(rate: number) {
    if (this.audio) this.audio.playbackRate = rate;
  }
  async toggle(id: string, url: string, rate: number) {
    if (
      id === this.current.id &&
      this.current.phase === "playing" &&
      this.audio
    ) {
      this.audio.pause();
      this.emit({ id, phase: "paused" });
      return;
    }
    const resume =
      id === this.current.id && this.current.phase === "paused" && this.audio;
    if (!resume) {
      this.stop();
      this.audio = this.create();
      this.audio.src = url;
    }
    const audio = this.audio!,
      request = ++this.generation;
    const active = () => request === this.generation;
    const fail = (message: string) => {
      if (!active()) return;
      ++this.generation;
      clearTimeout(this.timer);
      audio.pause();
      this.emit({ id, phase: "error", message });
    };
    audio.playbackRate = rate;
    audio.onended = () => {
      if (active()) {
        ++this.generation;
        clearTimeout(this.timer);
        this.emit({ id: null, phase: "idle" });
      }
    };
    audio.onerror = () =>
      fail(
        "This recording could not load. Check your connection and try again.",
      );
    this.emit({ id, phase: "loading" });
    this.timer = setTimeout(
      () => fail("Audio took too long to start. Try again."),
      20000,
    );
    try {
      await audio.play();
      if (active()) {
        clearTimeout(this.timer);
        this.emit({ id, phase: "playing" });
      }
    } catch {
      fail("Playback was blocked or unavailable. Tap Play to try again.");
    }
  }
}
