type SoundName = "correct" | "wrong" | "word" | "complete";

export class Sounds {
  private readonly ambient = new Audio("/audio/ambient.wav");
  private readonly effects: Record<SoundName, HTMLAudioElement> = {
    correct: new Audio("/audio/correct.wav"),
    wrong: new Audio("/audio/wrong.wav"),
    word: new Audio("/audio/word.wav"),
    complete: new Audio("/audio/complete.wav")
  };

  public constructor() {
    this.ambient.loop = true;
    this.ambient.volume = 0.2;
    for (const effect of Object.values(this.effects)) {
      effect.volume = 0.55;
    }
  }

  public startAmbient(): void {
    if (!this.ambient.paused) {
      return;
    }
    void this.ambient.play().catch(() => {});
  }

  public stopAmbient(): void {
    this.ambient.pause();
  }

  public play(name: SoundName): void {
    const effect = this.effects[name];
    effect.currentTime = 0;
    void effect.play().catch(() => {});
  }
}
