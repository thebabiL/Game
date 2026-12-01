import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomPhases, phases, regionStarts } from '../src/game/data/words.ts';
import { forestAssets, walkableSurfaces } from '../src/game/world/ForestLayout.ts';
import { assignLetters } from '../src/game/LetterSpawnManager.ts';
import { GameTimer } from '../src/game/GameTimer.ts';
import { GameProgressStorage, parseCustomWords } from '../src/game/GameProgressStorage.ts';
import { WordProgress } from '../src/game/WordProgress.ts';
import { PlayerAnimationController } from '../src/game/player/PlayerAnimationController.ts';
import { terrainHeight } from '../src/game/world/TerrainHeight.ts';

test('relevo varia nas cinco regiões e mantém encostas transitáveis', () => {
  const bounds = [[11, 54], [-20, 11], [-50, -20], [-78, -50], [-112, -78]];
  assert.equal(terrainHeight(0, 42), 0);
  for (const [south, north] of bounds) {
    let lowest = Infinity;
    let highest = -Infinity;
    for (let z = south; z <= north; z += 1) {
      for (let x = -28; x <= 28; x += 1) {
        const height = terrainHeight(x, z);
        lowest = Math.min(lowest, height);
        highest = Math.max(highest, height);
        assert.ok(Math.abs(terrainHeight(x + 0.325, z) - height) < 0.11);
        assert.ok(Math.abs(terrainHeight(x, z + 0.325) - height) < 0.11);
      }
    }
    assert.ok(highest - lowest > 2, `Relevo discreto entre ${south} e ${north}`);
  }
});

test('as quinze fases têm ordem, IDs e palavras únicos', () => {
  assert.equal(phases.length, 15);
  assert.deepEqual(phases.map((phase) => phase.word), [
    'SOL', 'LUA', 'FLOR', 'GATO', 'CASA', 'PATO', 'BOLA', 'SAPO', 'MESA',
    'NAVIO', 'PEIXE', 'BANANA', 'MACACO', 'ESTRELA', 'GIRASSOL'
  ]);
  assert.deepEqual(phases.map((phase) => phase.id), Array.from({ length: 15 }, (_, index) => index + 1));
  assert.equal(new Set(phases.map((phase) => phase.word)).size, 15);
  for (let index = 1; index < phases.length; index += 1) {
    assert.ok(phases[index].word.length >= phases[index - 1].word.length);
  }
});

test('lista personalizada valida palavras e gera fases com letras alcançáveis', () => {
  assert.deepEqual(parseCustomWords('  maçã  \nbanana\n\nSOL').words, ['MAÇÃ', 'BANANA', 'SOL']);
  for (const value of ['', 'SOL\nsol', 'CASA 2', 'A', 'ABCDEFGHIJKLM']) {
    assert.ok(parseCustomWords(value).error, `Entrada inválida aceita: ${value}`);
  }
  const words = ['CASA', 'BANANA', 'BORBOLETA', 'GIRASSOL', 'ABCDEFGHIJKL'];
  const custom = buildCustomPhases(words);
  assert.equal(custom.length, words.length);
  assert.deepEqual(custom.map((phase) => phase.word), words);
  for (const phase of custom) {
    assert.equal(phase.distractors.length, 3);
    assert.ok(phase.distractors.every((letter) => !phase.word.includes(letter)));
    for (let seed = 0; seed < 200; seed += 1) {
      const placed = assignLetters(phase, seed);
      assert.equal(placed.length, phase.word.length + 3);
      assert.equal(new Set(placed.map((item) => `${item.x},${item.z}`)).size, placed.length);
    }
  }
});

test('cada sorteio preserva letras repetidas e separa os pontos', () => {
  for (const phase of phases) {
    for (let seed = 0; seed < 200; seed += 1) {
      const positions = assignLetters(phase, seed);
      assert.equal(positions.length, phase.word.length + phase.distractors.length);
      assert.deepEqual(positions.map((item) => item.letter), [...phase.word, ...phase.distractors]);
      for (let index = 0; index < positions.length; index += 1) {
        for (let other = index + 1; other < positions.length; other += 1) {
          assert.ok(Math.hypot(positions[index].x - positions[other].x,
            positions[index].z - positions[other].z) >= 1.6);
        }
      }
    }
    assert.notDeepEqual(assignLetters(phase, 1), assignLetters(phase, 2));
  }
  assert.equal(assignLetters(phases[11], 7).filter((item) => item.letter === 'A').length, 3);
  assert.equal(assignLetters(phases[11], 7).filter((item) => item.letter === 'N').length, 2);
});

test('coleta exige a próxima letra, inclusive repetições de CASA e BANANA', () => {
  const progress = new WordProgress();
  progress.start('CASA');
  assert.equal(progress.collect('A'), 'wrong');
  assert.equal(progress.foundCount(), 0);
  assert.equal(progress.collect('C'), 'correct');
  assert.equal(progress.collect('A'), 'correct');
  assert.equal(progress.collect('A'), 'wrong');
  assert.equal(progress.collect('S'), 'correct');
  assert.equal(progress.collect('A'), 'complete');
  progress.start('BANANA');
  for (const letter of 'BANAN') assert.equal(progress.collect(letter), 'correct');
  assert.equal(progress.collect('A'), 'complete');
});

test('pontos ficam na região e afastados dos obstáculos sólidos', () => {
  const bounds = [[11, 54], [-20, 11], [-50, -20], [-78, -50], [-112, -78]];
  for (let regionIndex = 0; regionIndex < 5; regionIndex += 1) {
    const phase = phases[regionIndex];
    const [south, north] = bounds[regionIndex];
    assert.ok(regionStarts[regionIndex]);
    for (const point of phase.spawnPoints) {
      assert.ok(point.x > -29 && point.x < 29 && point.z > south + 1 && point.z < north - 1);
      if (point.y > 1.6) {
        const rock = walkableSurfaces.some((surface) =>
          Math.hypot(point.x - surface.x, point.z - surface.z) < 0.1);
        const log = forestAssets.some((asset) => asset.file.includes('FallenLog')
          && asset.places.some(([x, z]) => Math.hypot(point.x - x, point.z - z) < 0.1));
        assert.ok(rock || log, `Ponto alto sem superfície: ${point.x}, ${point.z}`);
        continue;
      }
      let clearance = Infinity;
      for (const asset of forestAssets) {
        if (!asset.solid) continue;
        for (const [x, z, , scale = 1] of asset.places) {
          const radius = (asset.file.startsWith('tree/') && !asset.file.includes('FallenLog')
            ? Math.max(asset.solid[0], asset.solid[2]) / 2
            : Math.hypot(asset.solid[0], asset.solid[2]) / 2) * scale;
          clearance = Math.min(clearance, Math.hypot(point.x - x, point.z - z) - radius);
        }
      }
      assert.ok(clearance >= 1, `Letra próxima de colisor: ${point.x}, ${point.z} (${clearance})`);
    }
  }
});

test('todos os pontos no chão têm rota aproximada a partir da entrada da região', () => {
  const bounds = [[12, 53], [-19, 10], [-49, -21], [-77, -51], [-111, -79]];
  const step = 0.75;
  for (let regionIndex = 0; regionIndex < 5; regionIndex += 1) {
    const [south, north] = bounds[regionIndex];
    const width = Math.floor(56 / step) + 1;
    const depth = Math.floor((north - south) / step) + 1;
    const xAt = (column) => -28 + column * step;
    const zAt = (row) => south + row * step;
    const toIndex = (column, row) => row * width + column;
    const clear = (x, z) => forestAssets.every((asset) => !asset.solid || asset.places.every(([px, pz, , scale = 1]) => {
      const radius = (asset.file.startsWith('tree/') && !asset.file.includes('FallenLog')
        ? Math.max(asset.solid[0], asset.solid[2]) / 2
        : Math.hypot(asset.solid[0], asset.solid[2]) / 2) * scale;
      return Math.hypot(x - px, z - pz) > radius + 0.45;
    }));
    const visited = new Uint8Array(width * depth);
    const start = regionStarts[regionIndex];
    assert.ok(clear(start.x, start.z), `Entrada bloqueada na região ${regionIndex + 1}`);
    const startX = Math.round((start.x + 28) / step);
    const startZ = Math.round((start.z - south) / step);
    const queue = [[startX, startZ]];
    visited[toIndex(startX, startZ)] = 1;
    for (let head = 0; head < queue.length; head += 1) {
      const [column, row] = queue[head];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = column + dx;
        const nz = row + dz;
        if (nx < 0 || nz < 0 || nx >= width || nz >= depth || visited[toIndex(nx, nz)]) continue;
        if (!clear(xAt(nx), zAt(nz))) continue;
        visited[toIndex(nx, nz)] = 1;
        queue.push([nx, nz]);
      }
    }
    for (const point of phases[regionIndex].spawnPoints) {
      if (point.y > 1.6) continue;
      const near = queue.some(([column, row]) => Math.hypot(xAt(column) - point.x, zAt(row) - point.z) < 1.4);
      assert.ok(near, `Sem rota aproximada: região ${regionIndex + 1}, ${point.x}, ${point.z}`);
    }
  }
});

test('cronômetro inicia, pausa, retoma e expira uma vez', () => {
  const timer = new GameTimer();
  assert.equal(timer.tick(10), false);
  timer.start(60);
  assert.equal(timer.tick(10), false);
  assert.equal(timer.remaining(), 50);
  timer.pause();
  timer.tick(40);
  assert.equal(timer.remaining(), 50);
  timer.resume();
  assert.equal(timer.tick(51), true);
  assert.equal(timer.tick(10), false);
  assert.equal(timer.remaining(), 0);
  timer.start(75);
  assert.equal(timer.remaining(), 75);
});

function memoryStorage(initial) {
  const values = new Map(initial ? [['trilha-das-letras:progress', initial]] : []);
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('progresso original e personalizado ficam separados e o salvamento antigo é migrado', () => {
  const memory = memoryStorage(JSON.stringify({
    schemaVersion: 1, completedPhaseIds: [1], musicVolume: 0.36,
    effectsVolume: 0.6, musicMuted: false, effectsMuted: false
  }));
  const progress = new GameProgressStorage(15, memory);
  assert.deepEqual(progress.get().completedPhaseIds, [1]);
  assert.equal(progress.get().wordMode, 'default');
  progress.setCustomWords(['CASA', 'BANANA']);
  assert.equal(progress.get().nextPhase, 1);
  progress.complete(1);
  assert.equal(progress.get().nextPhase, 2);
  const reopened = new GameProgressStorage(15, memory);
  assert.equal(reopened.get().wordMode, 'custom');
  assert.deepEqual(reopened.get().customWords, ['CASA', 'BANANA']);
  assert.deepEqual(reopened.get().completedPhaseIds, [1]);
  assert.equal(reopened.get().musicVolume, 0.36);
  reopened.useDefaultWords();
  assert.deepEqual(reopened.get().completedPhaseIds, [1]);
  reopened.setCustomWords(['CASA', 'BANANA']);
  assert.deepEqual(reopened.get().completedPhaseIds, [1]);
  reopened.setCustomWords(['CASA', 'FLOR']);
  assert.deepEqual(reopened.get().completedPhaseIds, []);
  reopened.useDefaultWords();
  assert.deepEqual(reopened.get().completedPhaseIds, [1]);
});

test('animações visuais priorizam coleta e dano sem mover o collider', () => {
  const pose = { position: { y: 0 }, rotation: { x: 0, z: 0 } };
  const walk = { starts: 0, stops: 0, speedRatio: 1,
    start() { this.starts += 1; }, stop() { this.stops += 1; }, reset() {} };
  const animation = new PlayerAnimationController(pose, 6.5);
  animation.setWalkAnimation(walk);
  animation.update(0.016, 0, 0, true);
  assert.equal(animation.currentState(), 'idle');
  animation.update(0.016, 6.5, 0, true);
  assert.equal(animation.currentState(), 'walk');
  assert.equal(walk.starts, 1);
  animation.react('collect');
  animation.update(0.016, 6.5, 0, true);
  assert.equal(animation.currentState(), 'collect');
  assert.ok(walk.stops > 0);
  animation.update(0.6, 6.5, 0, true);
  assert.equal(animation.currentState(), 'walk');
  animation.update(0.016, 6.5, 5, false);
  assert.equal(animation.currentState(), 'jump');
  animation.update(0.016, 6.5, -3, false);
  assert.equal(animation.currentState(), 'fall');
  animation.update(0.016, 0, 0, true);
  assert.equal(animation.currentState(), 'land');
  animation.react('hit');
  animation.update(0.016, 0, 0, true);
  assert.equal(animation.currentState(), 'hit');
  animation.update(0.6, 0, 0, true);
  assert.equal(animation.currentState(), 'idle');
  animation.reset();
  assert.equal(pose.position.y, 0);
  assert.equal(pose.rotation.x, 0);
  assert.equal(pose.rotation.z, 0);
});

test('progresso desbloqueia em sequência e sobrevive à reabertura', () => {
  const memory = memoryStorage();
  const progress = new GameProgressStorage(15, memory);
  progress.complete(3);
  assert.equal(progress.get().highestUnlockedPhase, 1);
  progress.complete(1);
  progress.complete(2);
  progress.complete(1);
  assert.deepEqual(progress.get().completedPhaseIds, [1, 2]);
  assert.equal(progress.get().nextPhase, 3);
  progress.setAudio({ musicVolume: 0.32, effectsVolume: 0.6, musicMuted: false, effectsMuted: true });
  const reopened = new GameProgressStorage(15, memory);
  assert.deepEqual(reopened.get().completedPhaseIds, [1, 2]);
  assert.equal(reopened.get().musicVolume, 0.32);
  assert.equal(reopened.get().effectsMuted, true);
});

test('a décima quinta fase conclui a sequência inteira sem abrir uma fase inexistente', () => {
  const progress = new GameProgressStorage(15, memoryStorage());
  for (let id = 1; id <= 15; id += 1) {
    assert.equal(progress.get().highestUnlockedPhase, id);
    progress.complete(id);
  }
  assert.deepEqual(progress.get().completedPhaseIds, phases.map((phase) => phase.id));
  assert.equal(progress.get().highestUnlockedPhase, 15);
  assert.equal(progress.get().nextPhase, 16);
});

test('as quinze palavras podem ser formadas com objetos de letra distintos', () => {
  const progress = new GameProgressStorage(15, memoryStorage());
  const word = new WordProgress();
  for (const phase of phases) {
    const pickups = assignLetters(phase, phase.id * 37).map((item) => ({ ...item, collected: false }));
    word.start(phase.word);
    assert.equal(word.collect(phase.distractors[0]), 'wrong');
    for (const letter of phase.word) {
      const pickup = pickups.find((item) => item.letter === letter && !item.collected);
      assert.ok(pickup);
      pickup.collected = true;
      const result = word.collect(pickup.letter);
      assert.ok(result === 'correct' || result === 'complete');
    }
    assert.ok(word.isComplete());
    assert.equal(pickups.filter((item) => item.collected).length, phase.word.length);
    progress.complete(phase.id);
  }
  assert.equal(progress.get().completedPhaseIds.length, 15);
});

test('salvamento corrompido ou indisponível não impede o jogo', () => {
  const bad = new GameProgressStorage(15, memoryStorage('{not-json'));
  assert.deepEqual(bad.get().completedPhaseIds, []);
  const skipped = new GameProgressStorage(15, memoryStorage(JSON.stringify({
    schemaVersion: 1, completedPhaseIds: [1, 3]
  })));
  assert.deepEqual(skipped.get().completedPhaseIds, []);
  const broken = new GameProgressStorage(15, {
    getItem: () => { throw new Error('indisponível'); },
    setItem: () => { throw new Error('indisponível'); }
  });
  broken.complete(1);
  assert.equal(broken.get().nextPhase, 2);
});

test('música e efeitos têm volumes independentes, inclusive ao silenciar', async () => {
  class FakeAudio {
    constructor(path) { this.path = path; this.paused = true; this.volume = 1; this.currentTime = 0; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  globalThis.Audio = FakeAudio;
  const { Sounds } = await import('../src/game/Sounds.ts');
  const sounds = new Sounds();
  sounds.applySettings({ musicVolume: 0.3, effectsVolume: 0.7, musicMuted: false, effectsMuted: true });
  assert.equal(sounds.ambient.volume, 0.3);
  assert.ok(Object.values(sounds.effects).every((effect) => effect.volume === 0));
  sounds.applySettings({ musicVolume: 0.3, effectsVolume: 0.7, musicMuted: true, effectsMuted: false });
  assert.equal(sounds.ambient.volume, 0);
  assert.ok(Object.values(sounds.effects).every((effect) => effect.volume === 0.7));
  delete globalThis.Audio;
});
