export class GameTimer {
  private seconds = 0;
  private running = false;

  public start(seconds: number): void {
    this.seconds = seconds;
    this.running = true;
  }

  public tick(deltaSeconds: number): boolean {
    if (!this.running) return false;
    this.seconds = Math.max(0, this.seconds - deltaSeconds);
    if (this.seconds > 0) return false;
    this.running = false;
    return true;
  }

  public pause(): void { this.running = false; }
  public resume(): void { if (this.seconds > 0) this.running = true; }
  public stop(): void { this.running = false; }
  public remaining(): number { return this.seconds; }
}
