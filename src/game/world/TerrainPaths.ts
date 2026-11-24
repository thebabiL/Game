import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";

type Point = readonly [x: number, z: number];

// Trilhas desenhadas à mão. Pintá-las no chão elimina bordas geométricas elevadas.
const routes: readonly { width: number; points: readonly Point[] }[] = [
  { width: 2.5, points: [[0, 44], [-3, 35], [3, 24], [0, 12], [0, 10], [5, 0],
    [-5, -10], [0, -19], [0, -21], [-6, -31], [5, -41], [0, -49], [0, -51],
    [5, -61], [-5, -71], [0, -77], [0, -79], [-6, -89], [5, -99], [0, -108]] },
  { width: 1.9, points: [[-3, 35], [-14, 34], [-19, 28], [-13, 20], [3, 24]] },
  { width: 1.9, points: [[3, 24], [14, 30], [20, 28], [15, 18], [0, 12]] },
  { width: 1.9, points: [[5, 0], [17, 5], [22, -6], [16, -15], [0, -19]] },
  { width: 1.9, points: [[5, 0], [-16, 3], [-21, -9], [-14, -16], [0, -19]] },
  { width: 1.9, points: [[-6, -31], [-20, -28], [-22, -39], [-15, -45], [0, -49]] },
  { width: 1.9, points: [[-6, -31], [13, -34], [21, -43], [0, -49]] },
  { width: 1.9, points: [[5, -61], [-20, -58], [-22, -69], [-17, -73], [0, -77]] },
  { width: 1.9, points: [[5, -61], [19, -58], [22, -68], [17, -74], [0, -77]] },
  { width: 1.9, points: [[-6, -89], [-19, -85], [-22, -99], [-18, -106], [0, -108]] },
  { width: 1.9, points: [[-6, -89], [18, -86], [22, -98], [15, -105], [0, -108]] }
];

export function paintDirtTrails(context: ICanvasRenderingContext, width: number, height: number): void {
  const random = (() => {
    let seed = 31415;
    return (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  const toX = (x: number): number => (x + 100) / 200 * width;
  const toY = (z: number): number => (113 - z) / 284 * height;
  const pixelsPerUnit = width / 200;

  for (const route of routes) {
    for (const [extraWidth, color] of [
      [4, "rgba(50, 42, 30, 0.14)"],
      [2, "rgba(74, 55, 35, 0.28)"],
      [0, "rgba(88, 64, 42, 0.68)"]
    ] as const) {
      context.beginPath();
      route.points.forEach(([x, z], index) => {
        if (index === 0) context.moveTo(toX(x), toY(z));
        else context.lineTo(toX(x), toY(z));
      });
      context.lineJoin = "round";
      context.lineWidth = (route.width + extraWidth) * pixelsPerUnit;
      context.strokeStyle = color;
      context.stroke();
    }
    // Algumas ilhas de grama quebram a aparência de uma faixa perfeitamente uniforme.
    context.fillStyle = "rgba(59, 84, 59, 0.42)";
    for (let segment = 0; segment < route.points.length - 1; segment += 1) {
      const start = route.points[segment];
      const end = route.points[segment + 1];
      if (start === undefined || end === undefined) continue;
      for (let fleck = 0; fleck < 16; fleck += 1) {
        const fraction = random();
        const offset = (random() - 0.5) * route.width;
        const x = start[0] + (end[0] - start[0]) * fraction + offset;
        const z = start[1] + (end[1] - start[1]) * fraction + offset;
        context.fillRect(toX(x), toY(z), 1 + random() * 3, 2 + random() * 4);
      }
    }
  }
}
