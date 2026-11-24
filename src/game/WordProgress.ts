export class WordProgress {
  private word = "";
  private index = 0;

  public start(word: string): void {
    this.word = word;
    this.index = 0;
  }

  public letters(): string { return this.word; }
  public foundCount(): number { return this.index; }
  public expected(): string | undefined { return this.word[this.index]; }
  public isComplete(): boolean { return this.index >= this.word.length; }

  public collect(letter: string): "wrong" | "correct" | "complete" {
    if (this.isComplete() || letter !== this.expected()) return "wrong";
    this.index += 1;
    return this.isComplete() ? "complete" : "correct";
  }
}
