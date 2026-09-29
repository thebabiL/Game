export type LetterPosition = {
  letter: string;
  x: number;
  y: number;
  z: number;
};

export const regions = [
  {
    word: "SOL",
    letters: [
      { letter: "S", x: -14, y: 1.4, z: 30 },
      { letter: "O", x: 1, y: 2, z: 31 },
      { letter: "L", x: -8, y: 1.4, z: 16 },
      { letter: "E", x: 12, y: 1.4, z: 35 },
      { letter: "R", x: -15, y: 1.4, z: 24 },
      { letter: "T", x: 13, y: 1.4, z: 20 }
    ] satisfies LetterPosition[]
  },
  {
    word: "GATO",
    letters: [
      { letter: "G", x: -13, y: 1.4, z: 4 },
      { letter: "A", x: 12, y: 1.4, z: -4 },
      { letter: "T", x: -10, y: 1.4, z: -10 },
      { letter: "O", x: 11, y: 1.4, z: -16 },
      { letter: "E", x: 12, y: 1.4, z: 6 },
      { letter: "R", x: -2, y: 1.4, z: 0 },
      { letter: "S", x: 5, y: 1.4, z: -11 },
      { letter: "L", x: -13, y: 1.4, z: -17 }
    ] satisfies LetterPosition[]
  },
  {
    word: "CASA",
    letters: [
      { letter: "C", x: -12, y: 1.4, z: -29 },
      { letter: "A", x: 10, y: 2.5, z: -35 },
      { letter: "S", x: -12, y: 1.4, z: -42 },
      { letter: "A", x: 13, y: 1.4, z: -44 },
      { letter: "E", x: 13, y: 1.4, z: -27 },
      { letter: "O", x: -3, y: 1.4, z: -33 },
      { letter: "T", x: 3, y: 1.4, z: -43 },
      { letter: "R", x: -15, y: 1.4, z: -46 }
    ] satisfies LetterPosition[]
  },
  {
    word: "LUA",
    letters: [
      { letter: "L", x: -11, y: 1.4, z: -59 },
      { letter: "U", x: 0, y: 2.1, z: -62 },
      { letter: "A", x: -12, y: 1.4, z: -71 },
      { letter: "R", x: 13, y: 1.4, z: -58 },
      { letter: "E", x: -13, y: 1.4, z: -66 },
      { letter: "T", x: 8, y: 1.4, z: -75 }
    ] satisfies LetterPosition[]
  },
  {
    word: "FLOR",
    letters: [
      { letter: "F", x: 11, y: 1.4, z: -86 },
      { letter: "L", x: -10, y: 1.4, z: -93 },
      { letter: "O", x: 1, y: 2.2, z: -94 },
      { letter: "R", x: -11, y: 1.4, z: -105 },
      { letter: "A", x: -9, y: 1.4, z: -85 },
      { letter: "S", x: 9, y: 1.4, z: -92 },
      { letter: "E", x: -3, y: 1.4, z: -99 },
      { letter: "T", x: 7, y: 1.4, z: -108 }
    ] satisfies LetterPosition[]
  }
] as const;
