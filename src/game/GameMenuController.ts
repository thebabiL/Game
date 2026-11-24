import type { AudioSettings, SavedProgress } from "./GameProgressStorage";
import type { PhaseConfig } from "./data/words";

type Screen = "none" | "menu" | "instructions" | "phases" | "pause" | "settings" | "phaseComplete" | "gameOver" | "end";

type Actions = {
  newGame: () => void;
  continueGame: () => void;
  selectPhase: (index: number) => void;
  resume: () => void;
  restart: () => void;
  mainMenu: () => void;
  nextPhase: () => void;
  pause: () => void;
  audioChanged: (settings: AudioSettings) => void;
  openPhases: () => void;
};

function required<T extends HTMLElement>(id: string): T {
  const element = document.querySelector<T>(`#${id}`);
  if (element === null) throw new Error(`Elemento da interface ausente: ${id}`);
  return element;
}

export class GameMenuController {
  private readonly hud = required<HTMLElement>("game-hud");
  private readonly screens: Record<Exclude<Screen, "none">, HTMLElement> = {
    menu: required("start-screen"), instructions: required("instructions-screen"),
    phases: required("phase-screen"), pause: required("pause-screen"),
    settings: required("settings-screen"), phaseComplete: required("phase-complete-screen"),
    gameOver: required("game-over-screen"), end: required("end-screen")
  };
  private settingsReturn: Screen = "menu";
  private audio: AudioSettings;

  public constructor(private readonly actions: Actions, audio: AudioSettings) {
    this.audio = { ...audio };
    required<HTMLButtonElement>("new-game-button").addEventListener("click", actions.newGame);
    required<HTMLButtonElement>("continue-button").addEventListener("click", actions.continueGame);
    required<HTMLButtonElement>("select-phase-button").addEventListener("click", () => {
      actions.openPhases(); this.show("phases");
    });
    required<HTMLButtonElement>("settings-button").addEventListener("click", () => this.openSettings("menu"));
    required<HTMLButtonElement>("instructions-button").addEventListener("click", () => this.show("instructions"));
    required<HTMLButtonElement>("instructions-back-button").addEventListener("click", () => this.show("menu"));
    required<HTMLButtonElement>("phase-back-button").addEventListener("click", actions.mainMenu);
    required<HTMLButtonElement>("pause-button").addEventListener("click", actions.pause);
    required<HTMLButtonElement>("resume-button").addEventListener("click", actions.resume);
    required<HTMLButtonElement>("restart-button").addEventListener("click", actions.restart);
    required<HTMLButtonElement>("pause-settings-button").addEventListener("click", () => this.openSettings("pause"));
    required<HTMLButtonElement>("main-menu-button").addEventListener("click", actions.mainMenu);
    required<HTMLButtonElement>("next-phase-button").addEventListener("click", actions.nextPhase);
    required<HTMLButtonElement>("completed-phases-button").addEventListener("click", () => {
      actions.openPhases(); this.show("phases");
    });
    required<HTMLButtonElement>("game-over-menu-button").addEventListener("click", actions.mainMenu);
    required<HTMLButtonElement>("end-menu-button").addEventListener("click", actions.mainMenu);
    required<HTMLButtonElement>("settings-back-button").addEventListener("click", () => this.show(this.settingsReturn));

    for (const id of ["music-volume", "effects-volume", "music-muted", "effects-muted"]) {
      required<HTMLInputElement>(id).addEventListener("input", () => this.readAudio());
      required<HTMLInputElement>(id).addEventListener("change", () => this.readAudio());
    }
    this.writeAudio();
    for (const id of ["new-game-button", "continue-button", "select-phase-button"]) {
      required<HTMLButtonElement>(id).disabled = true;
    }
    this.show("menu");
  }

  public assetsReady(): void {
    for (const id of ["new-game-button", "continue-button", "select-phase-button"]) {
      required<HTMLButtonElement>(id).disabled = false;
    }
    required("loading-label").textContent = "Seu progresso fica salvo neste navegador.";
  }

  public setContinueAvailable(available: boolean): void {
    required<HTMLButtonElement>("continue-button").disabled = !available;
  }

  public show(screen: Screen): void {
    for (const [name, element] of Object.entries(this.screens)) {
      element.classList.toggle("hidden", name !== screen);
    }
    this.hud.classList.toggle("hidden", !["none", "pause"].includes(screen));
  }

  public setPhase(phase: PhaseConfig, total: number, lives: number): void {
    required("region-label").textContent = `FASE ${phase.id} DE ${total} · REGIÃO ${phase.regionIndex + 1}`;
    this.setLives(lives);
    this.setTime(phase.timeLimitSeconds);
  }

  public setLives(lives: number): void {
    required("lives").textContent = `Vidas: ${lives}`;
  }

  public setTime(seconds: number): void {
    const value = Math.ceil(seconds);
    const minutes = Math.floor(value / 60).toString().padStart(2, "0");
    const rest = (value % 60).toString().padStart(2, "0");
    const timer = required("timer");
    timer.textContent = `${minutes}:${rest}`;
    timer.classList.toggle("urgent", seconds <= 15);
  }

  public setFeedback(message: string): void {
    required("feedback").textContent = message;
  }

  public renderPhases(phases: readonly PhaseConfig[], progress: SavedProgress): void {
    const list = required("phase-list");
    list.replaceChildren();
    for (const [index, phase] of phases.entries()) {
      const completed = progress.completedPhaseIds.includes(phase.id);
      const locked = phase.id > progress.highestUnlockedPhase;
      const button = document.createElement("button");
      button.type = "button";
      button.disabled = locked;
      button.className = locked ? "locked" : completed ? "completed" : "";
      const status = locked ? "Bloqueada" : completed ? "Concluída" : "Disponível";
      button.innerHTML = `<strong>${phase.id}. ${phase.word}</strong><small>${phase.word.length} letras · ${status}</small>`;
      button.addEventListener("click", () => this.actions.selectPhase(index));
      list.append(button);
    }
  }

  public phaseCompleted(phase: PhaseConfig, next: PhaseConfig | undefined): void {
    required("phase-complete-title").textContent = `${phase.word} concluída!`;
    required("phase-complete-text").textContent = next === undefined
      ? "Todas as palavras foram formadas."
      : `Fase ${phase.id} concluída. Próxima palavra: ${next.word}.`;
    required<HTMLButtonElement>("next-phase-button").hidden = next === undefined;
    this.show(next === undefined ? "end" : "phaseComplete");
  }

  public openSettings(from: "menu" | "pause"): void {
    this.settingsReturn = from;
    this.writeAudio();
    this.show("settings");
  }

  private writeAudio(): void {
    required<HTMLInputElement>("music-volume").value = String(Math.round(this.audio.musicVolume * 100));
    required<HTMLInputElement>("effects-volume").value = String(Math.round(this.audio.effectsVolume * 100));
    required<HTMLInputElement>("music-muted").checked = this.audio.musicMuted;
    required<HTMLInputElement>("effects-muted").checked = this.audio.effectsMuted;
  }

  private readAudio(): void {
    this.audio = {
      musicVolume: Number(required<HTMLInputElement>("music-volume").value) / 100,
      effectsVolume: Number(required<HTMLInputElement>("effects-volume").value) / 100,
      musicMuted: required<HTMLInputElement>("music-muted").checked,
      effectsMuted: required<HTMLInputElement>("effects-muted").checked
    };
    this.actions.audioChanged(this.audio);
  }
}
