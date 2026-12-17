export type SpeechState = {
  phase: "idle" | "playing" | "paused";
  error?: string;
};

/** Owns utterance events and watchdogs independently of React render lifetimes. */
export class DeviceSpeech {
  private request = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private utterance: SpeechSynthesisUtterance | undefined;
  private phase: SpeechState["phase"] = "idle";
  private duration = 30000;
  constructor(
    private synthesis: SpeechSynthesis,
    private update: (state: SpeechState) => void,
    private create = (text: string) => new SpeechSynthesisUtterance(text),
  ) {}
  private emit(phase: SpeechState["phase"], error?: string) {
    this.phase = phase;
    this.update({ phase, error });
  }
  stop() {
    ++this.request;
    clearTimeout(this.timer);
    this.utterance = undefined;
    try {
      this.synthesis.cancel();
    } catch {
      /* Cleanup must still release local state. */
    }
    this.emit("idle");
  }
  toggle(text: string, voice: SpeechSynthesisVoice, rate: number) {
    if (this.phase === "playing") {
      clearTimeout(this.timer);
      const request = this.request;
      this.emit("paused");
      try {
        this.synthesis.pause();
      } catch {
        this.fail(request);
      }
      return;
    }
    if (this.phase === "paused") {
      const request = this.request;
      this.emit("playing");
      this.arm(request, this.duration);
      try {
        this.synthesis.resume();
      } catch {
        this.fail(request);
      }
      return;
    }
    this.stop();
    const request = ++this.request;
    const utterance = this.create(text);
    this.utterance = utterance;
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    this.duration = Math.max(30000, (text.length * 1500) / rate);
    utterance.onstart = () => {
      if (request === this.request && this.phase !== "paused")
        this.arm(request, this.duration);
    };
    utterance.onend = () => {
      if (request !== this.request) return;
      ++this.request;
      clearTimeout(this.timer);
      this.utterance = undefined;
      this.emit("idle");
    };
    utterance.onerror = () => this.fail(request);
    this.emit("playing");
    this.arm(request, 7000);
    try {
      if (this.synthesis.paused) this.synthesis.resume();
      if (request === this.request) this.synthesis.speak(utterance);
    } catch {
      this.fail(request);
    }
  }
  private arm(request: number, ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail(request), ms);
  }
  private fail(request: number) {
    if (request !== this.request) return;
    ++this.request;
    clearTimeout(this.timer);
    this.utterance = undefined;
    try {
      this.synthesis.cancel();
    } catch {
      /* Cleanup must still release local state. */
    }
    this.emit(
      "idle",
      "Device speech could not start or finish. Try again, or choose another installed voice.",
    );
  }
}
