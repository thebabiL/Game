import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { Scene } from "@babylonjs/core/scene";

export function createNightSky(scene: Scene): void {
  // Seis faces planas evitam que as estrelas estiquem ao olhar para cima.
  let seed = 1979;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const faces = [
    { x: 0, y: 0, z: 500, rx: 0, ry: 0 },
    { x: 0, y: 0, z: -500, rx: 0, ry: Math.PI },
    { x: 500, y: 0, z: 0, rx: 0, ry: Math.PI / 2 },
    { x: -500, y: 0, z: 0, rx: 0, ry: -Math.PI / 2 },
    { x: 0, y: 500, z: 0, rx: Math.PI / 2, ry: 0 },
    { x: 0, y: -500, z: 0, rx: -Math.PI / 2, ry: 0 }
  ];
  for (const [index, face] of faces.entries()) {
    const texture = new DynamicTexture(`night-sky-${index}`, 512, scene, false);
    const context = texture.getContext();
    context.fillStyle = "#09172f";
    context.fillRect(0, 0, 512, 512);
    for (let star = 0; star < 110; star += 1) {
      const x = random() * 512;
      const y = random() * 512;
      const larger = random() > 0.96;
      context.fillStyle = `rgba(218, 230, 252, ${larger ? 0.9 : 0.45 + random() * 0.35})`;
      context.fillRect(x, y, larger ? 2 : 1, larger ? 2 : 1);
    }
    texture.update();

    const panel = MeshBuilder.CreatePlane(`night-sky-face-${index}`, { size: 1000 }, scene);
    panel.position.set(face.x, face.y, face.z);
    panel.rotation.set(face.rx, face.ry, 0);
    panel.infiniteDistance = true;
    panel.isPickable = false;
    panel.checkCollisions = false;
    const material = new StandardMaterial(`night-sky-material-${index}`, scene);
    material.emissiveTexture = texture;
    material.emissiveColor = Color3.Black();
    material.diffuseColor = Color3.Black();
    material.disableLighting = true;
    material.fogEnabled = false;
    material.backFaceCulling = false;
    panel.material = material;
  }
}
