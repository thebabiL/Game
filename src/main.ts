import "./styles.css";
import { LetterExplorationGame } from "./game/LetterExplorationGame";

function showRuntimeError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Falha durante a execução do jogo:", error);

  let errorPanel = document.querySelector<HTMLDivElement>(".runtime-error");
  if (errorPanel === null) {
    errorPanel = document.createElement("div");
    errorPanel.className = "runtime-error";
    document.body.append(errorPanel);
  }

  errorPanel.textContent = `Erro ao executar o jogo: ${message}`;
}

window.addEventListener("error", (event: ErrorEvent) => {
  showRuntimeError(event.error ?? event.message);
});

window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  showRuntimeError(event.reason);
});

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");

if (canvas === null) {
  throw new Error("Canvas principal do jogo não foi encontrado.");
}

try {
  const game = new LetterExplorationGame(canvas);
  game.start();
} catch (error: unknown) {
  showRuntimeError(error);
}
