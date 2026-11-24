// A mesma altura orienta o chão, a movimentação, os objetos e as letras.
// Colinas alongadas e ruído em escalas diferentes evitam ondas repetidas.
const landforms = [
  // SOL: clareira ondulada, com uma encosta suave perto da trilha.
  [-18, 35, 1.25, 11, 15, 0.25], [14, 25, -0.75, 13, 9, -0.35],
  [2, 19, 0.65, 8, 11, 0.4], [-21, 45, 0.65, 9, 8, 0],
  [-3, 33, 1.05, 7, 6, 0.15],
  // GATO: um vale baixo entre duas áreas arborizadas.
  [-19, -3, -0.85, 13, 10, -0.3], [15, -9, 1.45, 12, 16, 0.4],
  [-3, -12, 0.7, 9, 8, -0.2], [-1, -4, -0.7, 7, 9, 0.2],
  // CASA: terreno mais alto em torno das rochas.
  [-17, -34, 1.7, 11, 13, 0.35], [19, -43, 1.25, 13, 10, -0.3],
  [2, -39, -0.75, 9, 11, 0.25], [4, -36, 0.85, 8, 7, -0.3],
  // LUA: depressões e uma crista natural ao lado do caminho.
  [-16, -63, -1.05, 12, 14, 0.2], [17, -68, 1.7, 11, 13, -0.4],
  [-3, -73, -0.55, 8, 10, 0.4], [-3, -65, -0.8, 8, 7, 0.15],
  // FLOR: clareira entre colinas baixas e irregulares.
  [-18, -95, 1.35, 14, 11, -0.2], [17, -102, 1.55, 11, 14, 0.4],
  [1, -95, -0.65, 10, 8, -0.3], [3, -96, 0.8, 7, 8, -0.25],
  // Elevações do próprio solo integram os locais de exploração vertical.
  [-14, -30, 0.75, 7, 9, 0.3], [16, -68, 0.8, 8, 6, -0.35]
] as const;

function noise(x: number, z: number, spacing: number): number {
  const gx = Math.floor(x / spacing);
  const gz = Math.floor(z / spacing);
  const tx = x / spacing - gx;
  const tz = z / spacing - gz;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const value = (ix: number, iz: number): number => {
    const raw = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return (raw - Math.floor(raw)) * 2 - 1;
  };
  const top = value(gx, gz) * (1 - sx) + value(gx + 1, gz) * sx;
  const bottom = value(gx, gz + 1) * (1 - sx) + value(gx + 1, gz + 1) * sx;
  return top * (1 - sz) + bottom * sz;
}

function rawHeight(x: number, z: number): number {
  let height = 0.7 * noise(x, z, 27) + 0.38 * noise(x, z, 12) + 0.1 * noise(x, z, 5);
  for (const [hillX, hillZ, rise, radiusX, radiusZ, rotation] of landforms) {
    const dx = x - hillX;
    const dz = z - hillZ;
    const alongX = dx * Math.cos(rotation) + dz * Math.sin(rotation);
    const alongZ = dz * Math.cos(rotation) - dx * Math.sin(rotation);
    height += 1.25 * rise * Math.exp(-0.5 * ((alongX / radiusX) ** 2 + (alongZ / radiusZ) ** 2));
  }
  return height;
}

const startHeight = rawHeight(0, 42);

export function terrainHeight(x: number, z: number): number {
  return rawHeight(x, z) - startHeight;
}
