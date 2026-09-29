import "@babylonjs/loaders/glTF";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { Scene } from "@babylonjs/core/scene";

export async function loadModel(scene: Scene, path: string, warnIfMissing = true): Promise<AssetContainer | null> {
  try {
    const response = await fetch(path, { method: "HEAD" });
    if (!response.ok || response.headers.get("content-type")?.includes("text/html")) {
      throw new Error("arquivo não encontrado");
    }

    return await LoadAssetContainerAsync(path, scene);
  } catch {
    if (warnIfMissing) {
      console.warn(`Modelo externo não encontrado ou não pôde ser carregado: ${path}`);
    }
    return null;
  }
}
