import type { LetterPosition, PhaseConfig, SpawnPoint } from "./data/words";

const MINIMUM_SPACING = 2.2;

function randomFromSeed(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ value >>> 15, 1 | value);
    result ^= result + Math.imul(result ^ result >>> 7, 61 | result);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function farEnough(point: SpawnPoint, chosen: readonly SpawnPoint[], spacing: number): boolean {
  return chosen.every((other) => Math.hypot(point.x - other.x, point.z - other.z) >= spacing);
}

export function assignLetters(phase: PhaseConfig, seed: number): LetterPosition[] {
  const letters = [...phase.word, ...phase.distractors];
  const points = [...phase.spawnPoints];
  if (points.length < letters.length) {
    throw new Error(`Pontos insuficientes para a fase ${phase.id}.`);
  }

  const random = randomFromSeed(seed);
  for (let index = points.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [points[index], points[other]] = [points[other]!, points[index]!];
  }

  const chosen: SpawnPoint[] = [];
  for (const spacing of [MINIMUM_SPACING, 1.6]) {
    for (const point of points) {
      if (!chosen.includes(point) && farEnough(point, chosen, spacing)) chosen.push(point);
      if (chosen.length === letters.length) break;
    }
    if (chosen.length === letters.length) break;
  }
  if (chosen.length !== letters.length) {
    throw new Error(`Não foi possível distribuir as letras da fase ${phase.id}.`);
  }

  return letters.map((letter, index) => ({ letter, ...chosen[index]! }));
}
