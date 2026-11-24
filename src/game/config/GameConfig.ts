export const GameConfig = Object.freeze({
  player: {
    speed: 6.5,
    radius: 0.45,
    height: 1.8,
    jumpVelocity: 7.5,
    gravity: 18.0,
    startPosition: { x: 0, y: 1.05, z: 42 },
    modelPath: "/models/robot/low_poly_robot.glb",
    modelScale: 0.82,
    modelOffset: { x: 0, y: -0.79, z: -0.27 }
  },
  camera: {
    radius: 11,
    beta: 1.18,
    minBeta: 0.65,
    maxBeta: 2.8,
    targetOffset: { x: 0, y: 1.1, z: 0 }
  },
  lighting: {
    brightnessMultiplier: 1,
    ambientBaseIntensity: 0.25,
    playerBaseIntensity: 2.7,
    playerRange: 14
  }
} as const);
