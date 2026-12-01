export type AudioSettings = {
  musicVolume: number;
  effectsVolume: number;
  musicMuted: boolean;
  effectsMuted: boolean;
};

export type SavedProgress = AudioSettings & {
  schemaVersion: 2;
  wordMode: "default" | "custom";
  customWords: string[];
  completedPhaseIds: number[];
  highestUnlockedPhase: number;
  nextPhase: number;
};

type StoredProgress = AudioSettings & {
  schemaVersion: 2;
  wordMode: "default" | "custom";
  customWords: string[];
  defaultCompletedPhaseIds: number[];
  customCompletedPhaseIds: number[];
};

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;
const KEY = "trilha-das-letras:progress";
const MAX_CUSTOM_WORD_LENGTH = 12;
const VALID_LETTERS = /^[A-ZÁÀÂÃÉÊÍÓÔÕÚÜÇ]+$/;

export function parseCustomWords(text: string): { words: string[]; error: string | null } {
  const words = text.split(/\r?\n/).map((line) => line.trim().normalize("NFC").toLocaleUpperCase("pt-BR"))
    .filter((word) => word.length > 0);
  if (words.length === 0) return { words: [], error: "Digite pelo menos uma palavra." };
  for (const word of words) {
    if (!VALID_LETTERS.test(word)) return { words: [], error: `Use somente letras, sem espaços ou sinais: ${word}.` };
    if (word.length < 2 || word.length > MAX_CUSTOM_WORD_LENGTH) {
      return { words: [], error: `Cada palavra deve ter de 2 a ${MAX_CUSTOM_WORD_LENGTH} letras: ${word}.` };
    }
  }
  if (new Set(words).size !== words.length) return { words: [], error: "Remova as palavras duplicadas." };
  return { words, error: null };
}

function defaultProgress(): StoredProgress {
  return {
    schemaVersion: 2,
    wordMode: "default",
    customWords: [],
    defaultCompletedPhaseIds: [],
    customCompletedPhaseIds: [],
    musicVolume: 0.2,
    effectsVolume: 0.55,
    musicMuted: false,
    effectsMuted: false
  };
}

function validCompleted(value: unknown, phaseCount: number): number[] {
  if (!Array.isArray(value)) return [];
  const completed = [...new Set(value)];
  return completed.every((id, index) => Number.isInteger(id) && id === index + 1 && id <= phaseCount)
    ? completed as number[] : [];
}

function validVolume(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1
    ? value : fallback;
}

export class GameProgressStorage {
  private readonly store: KeyValueStore | null;
  private state: StoredProgress;

  public constructor(private readonly defaultPhaseCount: number, store?: KeyValueStore) {
    if (store !== undefined) {
      this.store = store;
    } else {
      try { this.store = localStorage; } catch { this.store = null; }
    }
    this.state = this.load();
  }

  public get(): SavedProgress {
    const completed = this.activeCompleted();
    const phaseCount = this.state.wordMode === "custom" ? this.state.customWords.length : this.defaultPhaseCount;
    return {
      schemaVersion: 2,
      wordMode: this.state.wordMode,
      customWords: [...this.state.customWords],
      completedPhaseIds: [...completed],
      highestUnlockedPhase: Math.min(phaseCount, completed.length + 1),
      nextPhase: completed.length + 1,
      musicVolume: this.state.musicVolume,
      effectsVolume: this.state.effectsVolume,
      musicMuted: this.state.musicMuted,
      effectsMuted: this.state.effectsMuted
    };
  }

  public complete(phaseId: number): void {
    const completed = this.activeCompleted();
    if (phaseId !== completed.length + 1) return;
    const phaseCount = this.state.wordMode === "custom" ? this.state.customWords.length : this.defaultPhaseCount;
    if (phaseId > phaseCount) return;
    completed.push(phaseId);
    this.save();
  }

  public setCustomWords(words: readonly string[]): void {
    const parsed = parseCustomWords(words.join("\n"));
    if (parsed.error !== null || parsed.words.some((word, index) => word !== words[index])) {
      throw new Error(parsed.error ?? "Lista de palavras inválida.");
    }
    const same = words.length === this.state.customWords.length
      && words.every((word, index) => word === this.state.customWords[index]);
    if (!same) {
      this.state.customWords = [...words];
      this.state.customCompletedPhaseIds = [];
    }
    this.state.wordMode = "custom";
    this.save();
  }

  public useDefaultWords(): void {
    this.state.wordMode = "default";
    this.save();
  }

  public setAudio(settings: AudioSettings): void {
    this.state.musicVolume = validVolume(settings.musicVolume, this.state.musicVolume);
    this.state.effectsVolume = validVolume(settings.effectsVolume, this.state.effectsVolume);
    this.state.musicMuted = settings.musicMuted;
    this.state.effectsMuted = settings.effectsMuted;
    this.save();
  }

  private activeCompleted(): number[] {
    return this.state.wordMode === "custom"
      ? this.state.customCompletedPhaseIds : this.state.defaultCompletedPhaseIds;
  }

  private load(): StoredProgress {
    const initial = defaultProgress();
    try {
      const raw = this.store?.getItem(KEY);
      if (!raw) return initial;
      const data: unknown = JSON.parse(raw);
      if (typeof data !== "object" || data === null) return initial;
      const saved = data as Record<string, unknown>;
      if (saved["schemaVersion"] !== 1 && saved["schemaVersion"] !== 2) return initial;
      const old = saved["schemaVersion"] === 1;
      const rawWords = old ? [] : saved["customWords"];
      const parsed = Array.isArray(rawWords) && rawWords.every((word) => typeof word === "string")
        ? parseCustomWords(rawWords.join("\n")) : { words: [], error: "Lista inválida" };
      const customWords = Array.isArray(rawWords) && parsed.error === null
        && parsed.words.every((word, index) => word === rawWords[index])
        ? parsed.words : [];
      return {
        schemaVersion: 2,
        wordMode: !old && saved["wordMode"] === "custom" && customWords.length > 0 ? "custom" : "default",
        customWords,
        defaultCompletedPhaseIds: validCompleted(old ? saved["completedPhaseIds"]
          : saved["defaultCompletedPhaseIds"], this.defaultPhaseCount),
        customCompletedPhaseIds: validCompleted(saved["customCompletedPhaseIds"], customWords.length),
        musicVolume: validVolume(saved["musicVolume"], initial.musicVolume),
        effectsVolume: validVolume(saved["effectsVolume"], initial.effectsVolume),
        musicMuted: typeof saved["musicMuted"] === "boolean" ? saved["musicMuted"] : false,
        effectsMuted: typeof saved["effectsMuted"] === "boolean" ? saved["effectsMuted"] : false
      };
    } catch {
      return initial;
    }
  }

  private save(): void {
    try { this.store?.setItem(KEY, JSON.stringify(this.state)); } catch { /* Navegação continua sem armazenamento. */ }
  }
}
