export type AudioSettings = {
  musicVolume: number;
  effectsVolume: number;
  musicMuted: boolean;
  effectsMuted: boolean;
};

export type SavedProgress = AudioSettings & {
  schemaVersion: 1;
  completedPhaseIds: number[];
  highestUnlockedPhase: number;
  nextPhase: number;
};

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;
const KEY = "trilha-das-letras:progress";

function defaultProgress(): SavedProgress {
  return {
    schemaVersion: 1,
    completedPhaseIds: [],
    highestUnlockedPhase: 1,
    nextPhase: 1,
    musicVolume: 0.2,
    effectsVolume: 0.55,
    musicMuted: false,
    effectsMuted: false
  };
}

function validVolume(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1
    ? value : fallback;
}

export class GameProgressStorage {
  private readonly store: KeyValueStore | null;
  private state: SavedProgress;

  public constructor(private readonly phaseCount: number, store?: KeyValueStore) {
    if (store !== undefined) {
      this.store = store;
    } else {
      try { this.store = localStorage; } catch { this.store = null; }
    }
    this.state = this.load();
  }

  public get(): SavedProgress {
    return { ...this.state, completedPhaseIds: [...this.state.completedPhaseIds] };
  }

  public complete(phaseId: number): void {
    if (phaseId > this.state.highestUnlockedPhase || phaseId < 1) return;
    if (!this.state.completedPhaseIds.includes(phaseId)) {
      this.state.completedPhaseIds.push(phaseId);
      this.state.completedPhaseIds.sort((a, b) => a - b);
    }
    this.state.highestUnlockedPhase = Math.min(this.phaseCount, this.state.completedPhaseIds.length + 1);
    this.state.nextPhase = this.state.completedPhaseIds.length + 1;
    this.save();
  }

  public setAudio(settings: AudioSettings): void {
    this.state.musicVolume = validVolume(settings.musicVolume, this.state.musicVolume);
    this.state.effectsVolume = validVolume(settings.effectsVolume, this.state.effectsVolume);
    this.state.musicMuted = settings.musicMuted;
    this.state.effectsMuted = settings.effectsMuted;
    this.save();
  }

  private load(): SavedProgress {
    const initial = defaultProgress();
    try {
      const raw = this.store?.getItem(KEY);
      if (!raw) return initial;
      const data: unknown = JSON.parse(raw);
      if (typeof data !== "object" || data === null || !("schemaVersion" in data)
        || data.schemaVersion !== 1) return initial;
      const saved = data as Partial<SavedProgress>;
      if (!Array.isArray(saved.completedPhaseIds)) return initial;
      const completed = [...new Set(saved.completedPhaseIds)];
      if (completed.some((id, index) => !Number.isInteger(id) || id !== index + 1 || id > this.phaseCount)) {
        return initial;
      }
      return {
        schemaVersion: 1,
        completedPhaseIds: completed,
        highestUnlockedPhase: Math.min(this.phaseCount, completed.length + 1),
        nextPhase: completed.length + 1,
        musicVolume: validVolume(saved.musicVolume, initial.musicVolume),
        effectsVolume: validVolume(saved.effectsVolume, initial.effectsVolume),
        musicMuted: typeof saved.musicMuted === "boolean" ? saved.musicMuted : false,
        effectsMuted: typeof saved.effectsMuted === "boolean" ? saved.effectsMuted : false
      };
    } catch {
      return initial;
    }
  }

  private save(): void {
    try { this.store?.setItem(KEY, JSON.stringify(this.state)); } catch { /* Navegação continua sem armazenamento. */ }
  }
}
