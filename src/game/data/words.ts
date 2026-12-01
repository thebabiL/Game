export type LetterPosition = { letter: string; x: number; y: number; z: number };
export type SpawnPoint = Omit<LetterPosition, "letter">;

export type PhaseConfig = {
  id: number;
  word: string;
  regionIndex: number;
  timeLimitSeconds: number;
  spawnPoints: readonly SpawnPoint[];
  distractors: readonly string[];
};

// Y é a altura acima do terreno. As pedras altas têm acesso por salto.
const regionCoordinates = [
  [
    [-20, 1.4, 34], [14, 2.7, 29], [-15, 1.4, 18], [21, 1.4, 41], [-23, 1.4, 25], [18, 1.4, 17],
    [-12, 1.4, 46], [-8, 1.4, 27], [0, 1.4, 23], [9, 1.4, 43], [22, 1.4, 27], [-20, 1.4, 16],
    [4, 1.4, 33], [16, 1.4, 48], [-4, 1.4, 47], [-1, 1.4, 16], [-16, 1.4, 39], [7, 1.4, 19]
  ],
  [
    [17, 1.4, 5], [-18, 2.55, -3], [19.5, 1.4, -10.5], [-14, 1.4, -16], [-23, 1.4, 5], [11, 1.4, -1],
    [-22, 1.4, -12], [22, 1.4, -18], [0, 1.4, 6], [-8, 1.4, 3], [7, 1.4, -8.5], [0, 1.4, -12],
    [-10, 1.4, -9], [14, 1.4, -16], [-14, 1.4, 9], [22, 1.4, 9], [-5, 1.4, -18], [5, 1.4, -17]
  ],
  [
    [-20, 1.4, -27.5], [-14, 1.4, -30], [-17, 1.4, -40], [19, 1.4, -46], [19, 1.4, -25], [-5, 1.4, -33],
    [8, 1.4, -44], [-24, 1.4, -47], [0, 1.4, -25], [9, 1.4, -22], [-8, 1.4, -30], [8, 1.4, -36],
    [-7, 1.4, -44], [11, 1.4, -44], [-14, 1.4, -48], [22, 1.4, -36], [4, 1.4, -47], [-12, 1.4, -22]
  ],
  [
    [-20, 1.4, -58], [16, 1.4, -68], [-17, 1.4, -72], [18.5, 1.4, -52], [-23, 1.4, -66], [18, 1.4, -74],
    [0, 1.4, -55], [-9, 1.4, -58], [10, 1.4, -58], [-7, 1.4, -67], [5.5, 1.4, -72.5], [-2, 1.4, -74],
    [20, 1.4, -65], [-14, 1.4, -53], [13, 1.4, -75], [22, 1.4, -76], [-24.5, 1.4, -76], [4, 1.4, -62]
  ],
  [
    [18, 1.4, -86], [-20, 1.4, -93], [14, 2.7, -99], [-18, 1.4, -105], [-18, 1.4, -83], [22, 1.4, -92],
    [-4, 1.4, -101], [-7, 1.9, -99], [0, 1.4, -84], [-10, 1.4, -85], [9.5, 1.4, -87], [-8.5, 1.4, -93.5],
    [8, 1.4, -95], [0, 1.4, -103], [18, 1.4, -106], [-15, 1.4, -110], [10, 1.4, -106], [3, 1.4, -91]
  ]
] as const;

const regionPoints: readonly (readonly SpawnPoint[])[] = regionCoordinates.map((coordinates) =>
  coordinates.map(([x, y, z]) => ({ x, y, z }))
);

const phaseWords = [
  ["SOL", ["E", "R", "T"]], ["LUA", ["E", "R", "T"]],
  ["FLOR", ["A", "S", "E"]], ["GATO", ["E", "R", "S"]],
  ["CASA", ["E", "O", "T"]], ["PATO", ["E", "R", "S"]],
  ["BOLA", ["E", "R", "T"]], ["SAPO", ["E", "R", "T"]],
  ["MESA", ["R", "T", "O"]], ["NAVIO", ["E", "R", "T"]],
  ["PEIXE", ["A", "O", "S"]], ["BANANA", ["E", "R", "T", "O"]],
  ["MACACO", ["E", "R", "T", "S"]], ["ESTRELA", ["O", "P", "C", "D"]],
  ["GIRASSOL", ["E", "T", "P", "M"]]
] as const;

export const phases: readonly PhaseConfig[] = phaseWords.map(([word, distractors], index) => ({
  id: index + 1,
  word,
  regionIndex: index % 5,
  timeLimitSeconds: 60 + Math.max(0, word.length - 3) * 15,
  spawnPoints: regionPoints[index % 5] ?? [],
  distractors
}));

export function buildCustomPhases(words: readonly string[]): readonly PhaseConfig[] {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return words.map((word, index) => {
    const available = [...alphabet].filter((letter) => !word.includes(letter));
    const distractors = Array.from({ length: 3 }, (_, offset) => available[(index * 5 + offset) % available.length]!);
    return {
      id: index + 1,
      word,
      regionIndex: index % regionPoints.length,
      timeLimitSeconds: 60 + Math.max(0, word.length - 3) * 15,
      spawnPoints: regionPoints[index % regionPoints.length] ?? [],
      distractors
    };
  });
}

export const regionStarts: readonly SpawnPoint[] = [
  { x: 0, y: 1.05, z: 42 }, { x: 0, y: 1.05, z: 5 },
  { x: 0, y: 1.05, z: -29 }, { x: 0, y: 1.05, z: -60 },
  { x: 0, y: 1.05, z: -90 }
];
