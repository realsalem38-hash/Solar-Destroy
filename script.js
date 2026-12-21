
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// ==========================================
// SOLAR DESTROY
// ==========================================

const RADIUS = 2.2;
const INNER_RADIUS = 1.88;

const MAX_FRAGMENTS = 55;
const MAX_EFFECTS = 24;
const MAX_PARTICLES = 35;
const MAX_CHUNKS_PER_HIT = 8;

const game = document.getElementById("game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050b);

const camera = new THREE.PerspectiveCamera(
  45,
  innerWidth / innerHeight,
  0.1,
  500
);

camera.position.set(0, 1.2, 7.5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

game.appendChild(renderer.domElement);

// ==========================================
// CAMERA
// ==========================================

const controls = new OrbitControls(
  camera,
  renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 3.1;
controls.maxDistance = 13;
controls.rotateSpeed = 0.65;
controls.zoomSpeed = 0.8;

// ==========================================
// LIGHTS
// ==========================================

scene.add(
  new THREE.AmbientLight(0x8490a5, 0.65)
);

const sun = new THREE.DirectionalLight(
  0xffefd7,
  3.2
);

sun.position.set(-5, 3, 6);
scene.add(sun);

const fillLight = new THREE.DirectionalLight(
  0x777b9b,
  0.45
);

fillLight.position.set(5, -3, -4);
scene.add(fillLight);

// ==========================================
// STARS
// ==========================================

function createStars() {
  const positions = [];

  for (let i = 0; i < 1800; i++) {
    const radius = 35 + Math.random() * 70;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi)
    );
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.10,
    transparent: true,
    opacity: 0.85
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return points;
}

const stars = createStars();

// ==========================================
// PLANET
// ==========================================

const planet = new THREE.Group();
scene.add(planet);

const loader = new THREE.TextureLoader();

const surfaceMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.95,
  metalness: 0
});

const mantleMaterial = new THREE.MeshStandardMaterial({
  color: 0x963b1b,
  roughness: 0.9,
  emissive: 0x481000,
  emissiveIntensity: 0.8
});

const outerCoreMaterial = new THREE.MeshStandardMaterial({
  color: 0xff681c,
  roughness: 0.55,
  emissive: 0xff3000,
  emissiveIntensity: 1.5
});

const innerCoreMaterial = new THREE.MeshStandardMaterial({
  color: 0xffc34d,
  roughness: 0.35,
  emissive: 0xff8b00,
  emissiveIntensity: 2.1
});

const rockMaterial = new THREE.MeshStandardMaterial({
  color: 0x594237,
  roughness: 0.98,
  flatShading: true
});

const hotRockMaterial = new THREE.MeshStandardMaterial({
  color: 0x9d4825,
  roughness: 0.95,
  emissive: 0x651800,
  emissiveIntensity: 0.9,
  flatShading: true
});

let earthTexture = null;
let surfaceMesh = null;
let innerLayers = null;

const pieces = [];
const fragments = [];
const effects = [];

let planetReady = false;
let selectedWeapon = "asteroid";
let notificationTimer = null;

// ==========================================
// TEXTURE
// ==========================================

function loadEarthTexture() {
  return new Promise(resolve => {
    loader.load(
      "https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg",
      texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        earthTexture = texture;
        surfaceMaterial.map = texture;
        surfaceMaterial.needsUpdate = true;
        resolve();
      },
      undefined,
      () => {
        console.warn("Earth texture unavailable.");
        resolve();
      }
    );
  });
}

// ==========================================
// NOTIFICATION
// ==========================================

function showNotification(message) {
  const element = document.getElementById("notification");

  element.textContent = message;
  element.style.opacity = "1";

  clearTimeout(notificationTimer);

  notificationTimer = setTimeout(() => {
    element.style.opacity = "0";
  }, 1700);
}

function hideLoading() {
  const loading = document.getElementById("loading");

  loading.style.opacity = "0";

  setTimeout(() => {
    loading.style.display = "none";
  }, 850);
}

// ==========================================
// DISPOSE
// ==========================================

function disposeObject(object) {
  object.traverse(child => {
    if (child.geometry) {
      child.geometry.dispose();
    }

    // Do not dispose shared materials here.
  });
}

// ==========================================
// INNER LAYERS
// ==========================================

function createInnerLayers() {
  const mantle = new THREE.Mesh(
    new THREE.SphereGeometry(1.91, 40, 40),
    mantleMaterial
  );

  const outerCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.48, 36, 36),
    outerCoreMaterial
  );

  const innerCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.94, 32, 32),
    innerCoreMaterial
  );

  const coreLight = new THREE.PointLight(
    0xff4800,
    2.2,
    7
  );

  planet.add(mantle);
  planet.add(outerCore);
  planet.add(innerCore);
  planet.add(coreLight);

  return {
    mantle,
    outerCore,
    innerCore,
    coreLight
  };
}

// ==========================================
// BUILD PLANET
// ==========================================

function buildPlanet() {
  if (surfaceMesh) {
    planet.remove(surfaceMesh);
    disposeObject(surfaceMesh);
    surfaceMesh = null;
  }

  if (innerLayers) {
    planet.remove(innerLayers.mantle);
    planet.remove(innerLayers.outerCore);
    planet.remove(innerLayers.innerCore);
    planet.remove(innerLayers.coreLight);
  }

  pieces.length = 0;
  innerLayers = createInnerLayers();

  // Moderate geometry detail for mobile.
  const base = new THREE.IcosahedronGeometry(
    RADIUS,
    3
  ).toNonIndexed();

  const pos = base.attributes.position;
  const uv = base.attributes.uv;

  for (let i = 0; i < pos.count; i += 3) {
    pieces.push({
      a: new THREE.Vector3().fromBufferAttribute(pos, i),
      b: new THREE.Vector3().fromBufferAttribute(pos, i + 1),
      c: new THREE.Vector3().fromBufferAttribute(pos, i + 2),

      uvA: new THREE.Vector2().fromBufferAttribute(uv, i),
      uvB: new THREE.Vector2().fromBufferAttribute(uv, i + 1),
      uvC: new THREE.Vector2().fromBufferAttribute(uv, i + 2),

      removed: false
    });
  }

  base.dispose();

  rebuildSurface();

  planet.visible = true;
  planetReady = true;

  hideLoading();
}

// ==========================================
// REBUILD SURFACE AS ONE MESH
// ==========================================

function rebuildSurface() {
  if (surfaceMesh) {
    planet.remove(surfaceMesh);
    disposeObject(surfaceMesh);
    surfaceMesh = null;
  }

  const vertices = [];
  const uvs = [];

  for (const piece of pieces) {
    if (piece.removed) continue;

    vertices.push(
      ...piece.a.toArray(),
      ...piece.b.toArray(),
      ...piece.c.toArray()
    );

    uvs.push(
      piece.uvA.x, piece.uvA.y,
      piece.uvB.x, piece.uvB.y,
      piece.uvC.x, piece.uvC.y
    );
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3)
  );

  geometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(uvs, 2)
  );

  geometry.computeVertexNormals();

  surfaceMesh = new THREE.Mesh(
    geometry,
    surfaceMaterial
  );

  planet.add(surfaceMesh);
}

// ==========================================
// FRAGMENT LIMIT
// ==========================================

function enforceFragmentLimit() {
  while (fragments.length > MAX_FRAGMENTS) {
    const old = fragments.shift();

    scene.remove(old.mesh);
    disposeObject(old.mesh);
  }
}

// ==========================================
// CREATE IRREGULAR ROCK
// ==========================================

function createRockGeometry(size) {
  const geometry = new THREE.IcosahedronGeometry(
    size,
    1
  );

  const positions = geometry.attributes.position;

  // Distort vertices to make a rough, irregular rock.
  for (let i = 0; i < positions.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(
      positions,
      i
    );

    const variation = 0.68 + Math.random() * 0.65;

    v.multiplyScalar(variation);

    positions.setXYZ(i, v.x, v.y, v.z);
  }

  geometry.computeVertexNormals();

  return geometry;
}

// ==========================================
// ADD ROCK FRAGMENT
// ==========================================

function addRockFragment(position, size, direction, speed) {
  const group = new THREE.Group();

  group.position.copy(position);

  const rock = new THREE.Mesh(
    createRockGeometry(size),
    Math.random() > 0.35 ? rockMaterial : hotRockMaterial
  );

  rock.scale.set(
    0.8 + Math.random() * 0.7,
    0.65 + Math.random() * 0.8,
    0.75 + Math.random() * 0.65
  );

  group.add(rock);

  // Small glowing exposed interior.
  const molten = new THREE.Mesh(
    new THREE.IcosahedronGeometry(size * 0.42, 1),
    new THREE.MeshBasicMaterial({
      color: 0xff571c
    })
  );

  molten.position.set(
    (Math.random() - 0.5) * size * 0.35,
    (Math.random() - 0.5) * size * 0.35,
    (Math.random() - 0.5) * size * 0.35
  );

  group.add(molten);

  scene.add(group);

  const velocity = direction.clone()
    .normalize()
    .multiplyScalar(speed);

  velocity.add(
    new THREE.Vector3(
      (Math.random() - 0.5) * 0.65,
      (Math.random() - 0.5) * 0.65,
      (Math.random() - 0.5) * 0.65
    )
  );

  fragments.push({
    mesh: group,
    velocity,
    angularVelocity: new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 4
    )
  });

  enforceFragmentLimit();
}

// ==========================================
// CREATE EFFECT
// ==========================================

function addEffect(effect) {
  while (effects.length >= MAX_EFFECTS) {
    const old = effects.shift();

    scene.remove(old.mesh);
    disposeObject(old.mesh);
  }

  effects.push(effect);
}

// ==========================================
// PARTICLES
// ==========================================

function createExplosion(position, color, count = 30, power = 1) {
  count = Math.min(count, MAX_PARTICLES);

  const geometry = new THREE.BufferGeometry();

  const positions = [];
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions.push(0, 0, 0);

    const velocity = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).normalize().multiplyScalar(
      (0.5 + Math.random() * 2) * power
    );

    velocities.push(velocity);
  }

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  const material = new THREE.PointsMaterial({
    color,
    size: 0.09,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const mesh = new THREE.Points(geometry, material);

  mesh.position.copy(position);
  scene.add(mesh);

  addEffect({
    type: "particles",
    mesh,
    velocities,
    life: 1.3,
    maxLife: 1.3
  });
}

// ==========================================
// FLASH
// ==========================================

function createFlash(position, color, size) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(size, 12, 12),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  mesh.position.copy(position);
  scene.add(mesh);

  addEffect({
    type: "flash",
    mesh,
    life: 0.35,
    maxLife: 0.35
  });
}

// ==========================================
// SHOCKWAVE
// ==========================================

function createShockwave(position, color, size) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 12),
    new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: 0.65
    })
  );

  mesh.position.copy(position);
  scene.add(mesh);

  addEffect({
    type: "shockwave",
    mesh,
    size,
    life: 0.7,
    maxLife: 0.7
  });
}

// ==========================================
// REMOVE PLANET PIECES
// ==========================================

function removePlanetPieces(localPoint, radius, power, color) {
  if (!planetReady || !surfaceMesh) return 0;

  const normal = localPoint.clone().normalize();
  const selected = [];

  for (const piece of pieces) {
    if (piece.removed) continue;

    const center = piece.a.clone()
      .add(piece.b)
      .add(piece.c)
      .divideScalar(3)
      .normalize();

    const distance = normal.angleTo(center) * RADIUS;

    if (distance < radius) {
      selected.push(piece);
    }
  }

  if (!selected.length) {
    showNotification("NO SURFACE LEFT HERE");
    return 0;
  }

  planet.updateMatrixWorld(true);

  for (const piece of selected) {
    piece.removed = true;
  }

  // Rebuild remaining planet surface.
  rebuildSurface();

  // Group selected triangles into a limited number of rocks.
  const batchCount = Math.min(
    MAX_CHUNKS_PER_HIT,
    selected.length
  );

  const batches = Array.from(
    { length: batchCount },
    () => []
  );

  selected.forEach((piece, index) => {
    batches[index % batchCount].push(piece);
  });

  for (const batch of batches) {
    const center = new THREE.Vector3();

    let count = 0;

    for (const piece of batch) {
      for (const vertex of [piece.a, piece.b, piece.c]) {
        center.add(
          vertex.clone().applyMatrix4(planet.matrixWorld)
        );

        count++;
      }
    }

    center.divideScalar(count);

    const direction = center.clone()
      .sub(planet.getWorldPosition(new THREE.Vector3()))
      .normalize();

    const size = Math.min(
      0.42,
      0.12 + batch.length * 0.006
    );

    addRockFragment(
      center,
      size,
      direction,
      1.0 + power * 0.35
    );
  }

  const worldPoint = planet.localToWorld(
    localPoint.clone()
  );

  createExplosion(worldPoint, color, 30, power);
  createFlash(worldPoint, color, 0.3);
  createShockwave(worldPoint, color, radius * 2.2);

  return selected.length;
}

// ==========================================
// ASTEROID
// ==========================================

function fireAsteroid(localPoint) {
  const worldPoint = planet.localToWorld(
    localPoint.clone()
  );

  const direction = worldPoint.clone()
    .sub(planet.getWorldPosition(new THREE.Vector3()))
    .normalize();

  const start = worldPoint.clone().add(
    direction.clone().multiplyScalar(5)
  );

  const asteroid = new THREE.Mesh(
    createRockGeometry(0.22),
    rockMaterial
  );

  asteroid.position.copy(start);

  const light = new THREE.PointLight(
    0xff6b20,
    2,
    2
  );

  asteroid.add(light);
  scene.add(asteroid);

  addEffect({
    type: "projectile",
    mesh: asteroid,
    start,
    target: worldPoint,
    elapsed: 0,
    duration: 0.65,
    localPoint: localPoint.clone()
  });

  showNotification("ASTEROID INCOMING");
}

// ==========================================
// LASER
// ==========================================

function fireLaser(localPoint) {
  const worldPoint = planet.localToWorld(
    localPoint.clone()
  );

  const direction = worldPoint.clone()
    .sub(planet.getWorldPosition(new THREE.Vector3()))
    .normalize();

  const start = worldPoint.clone().add(
    direction.multiplyScalar(5)
  );

  const geometry = new THREE.BufferGeometry().setFromPoints([
    start,
    worldPoint
  ]);

  const beam = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({
      color: 0x30eaff,
      transparent: true,
      opacity: 1
    })
  );

  scene.add(beam);

  addEffect({
    type: "laser",
    mesh: beam,
    life: 0.22,
    maxLife: 0.22
  });

  removePlanetPieces(localPoint, 0.24, 2, 0x28cfff);

  showNotification("LASER IMPACT");
}

// ==========================================
// WEAPONS
// ==========================================

function fireNuke(localPoint) {
  removePlanetPieces(localPoint, 0.78, 3, 0xff7424);
  showNotification("NUCLEAR DETONATION");
}

function destroyRegion(localPoint) {
  removePlanetPieces(localPoint, 0.53, 2.3, 0xff5125);
  showNotification("REGIONAL DESTRUCTION");
}

function disintegrate(localPoint) {
  removePlanetPieces(localPoint, 1.0, 3.8, 0x40dfff);
  showNotification("MATTER DISINTEGRATED");
}

function attack(localPoint) {
  if (!planetReady) return;

  switch (selectedWeapon) {
    case "asteroid":
      fireAsteroid(localPoint);
      break;

    case "laser":
      fireLaser(localPoint);
      break;

    case "nuke":
      fireNuke(localPoint);
      break;

    case "region":
      destroyRegion(localPoint);
      break;

    case "disintegrate":
      disintegrate(localPoint);
      break;
  }
}

// ==========================================
// WEAPON SELECTOR
// ==========================================

const descriptions = {
  asteroid: "Launch an asteroid and tear out planet pieces.",
  laser: "Burn through the planetary surface.",
  nuke: "Massive explosion with a wide destruction radius.",
  region: "Remove a large region of the planet.",
  disintegrate: "Disintegrate a large amount of matter."
};

document.querySelectorAll(".weapon").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".weapon").forEach(b => {
      b.classList.remove("active");
    });

    button.classList.add("active");

    selectedWeapon = button.dataset.weapon;

    document.getElementById(
      "weapon-description"
    ).textContent = descriptions[selectedWeapon];
  });
});

// ==========================================
// POINTER AND RAYCASTER
// ==========================================

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let pointerStart = null;

renderer.domElement.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;

  pointerStart = {
    x: event.clientX,
    y: event.clientY
  };
});

renderer.domElement.addEventListener("pointerup", event => {
  if (!pointerStart) return;

  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;

  const moved = Math.sqrt(dx * dx + dy * dy);

  pointerStart = null;

  if (moved > 7) return;
  if (!planetReady || !surfaceMesh) return;

  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObject(surfaceMesh, false);

  if (!hits.length) return;

  const localPoint = planet.worldToLocal(
    hits[0].point.clone()
  );

  attack(localPoint);
});

// ==========================================
// DESTROY ENTIRE PLANET
// ==========================================

function destroyEntirePlanet() {
  if (!planetReady) {
    showNotification("PLANET ALREADY DESTROYED");
    return;
  }

  planet.updateMatrixWorld(true);

  const center = planet.getWorldPosition(
    new THREE.Vector3()
  );

  // Remove the complete visible planet.
  planet.visible = false;
  planetReady = false;

  // Create irregular fragments around the entire globe.
  const totalRocks = 55;

  for (let i = 0; i < totalRocks; i++) {
    const direction = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1
    ).normalize();

    const distance = RADIUS * (
      0.65 + Math.random() * 0.35
    );

    const position = center.clone().add(
      direction.clone().multiplyScalar(distance)
    );

    const size = 0.12 + Math.random() * 0.28;

    addRockFragment(
      position,
      size,
      direction,
      1.5 + Math.random() * 3.5
    );
  }

  // Huge explosion at the planet's center.
  createExplosion(center, 0xff5a19, 35, 4);
  createFlash(center, 0xff9b32, 1.7);
  createShockwave(center, 0xff5722, 9);

  showNotification("EARTH COMPLETELY DESTROYED");
}

// ==========================================
// RESTORE PLANET
// ==========================================

function restoreEarth() {
  // Remove all existing fragments.
  for (const fragment of fragments) {
    scene.remove(fragment.mesh);
    disposeObject(fragment.mesh);
  }

  fragments.length = 0;

  // Remove all effects and projectiles.
  for (const effect of effects) {
    scene.remove(effect.mesh);
    disposeObject(effect.mesh);
  }

  effects.length = 0;

  planet.visible = true;

  buildPlanet();

  showNotification("EARTH RESTORED");
}

document.getElementById("reset-button").addEventListener(
  "click",
  restoreEarth
);

document.getElementById("destroy-all-button").addEventListener(
  "click",
  destroyEntirePlanet
);

// ==========================================
// FRAGMENT MOVEMENT
// ==========================================

function updateFragments(delta) {
  for (const fragment of fragments) {
    fragment.mesh.position.addScaledVector(
      fragment.velocity,
      delta
    );

    fragment.mesh.rotation.x +=
      fragment.angularVelocity.x * delta;

    fragment.mesh.rotation.y +=
      fragment.angularVelocity.y * delta;

    fragment.mesh.rotation.z +=
      fragment.angularVelocity.z * delta;

    // No gravity: only a tiny space drag.
    fragment.velocity.multiplyScalar(
      Math.pow(0.997, delta * 60)
    );
  }
}

// ==========================================
// PARTICLE UPDATE
// ==========================================

function updateParticleEffect(effect, delta) {
  const positions = effect.mesh.geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(
      i,
      positions.getX(i) + effect.velocities[i].x * delta,
      positions.getY(i) + effect.velocities[i].y * delta,
      positions.getZ(i) + effect.velocities[i].z * delta
    );

    effect.velocities[i].multiplyScalar(0.985);
  }

  positions.needsUpdate = true;

  effect.mesh.material.opacity = Math.max(
    0,
    effect.life / effect.maxLife
  );
}

// ==========================================
// EFFECT UPDATE
// ==========================================

function updateEffects(delta) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];

    if (effect.type === "projectile") {
      effect.elapsed += delta;

      const t = Math.min(
        effect.elapsed / effect.duration,
        1
      );

      effect.mesh.position.lerpVectors(
        effect.start,
        effect.target,
        t
      );

      effect.mesh.rotation.x += delta * 5;
      effect.mesh.rotation.y += delta * 4;

      if (t >= 1) {
        removePlanetPieces(
          effect.localPoint,
          0.42,
          2.6,
          0xff7b32
        );

        showNotification("ASTEROID IMPACT");

        scene.remove(effect.mesh);
        disposeObject(effect.mesh);

        effects.splice(i, 1);
      }

      continue;
    }

    effect.life -= delta;

    const progress = Math.max(
      0,
      1 - effect.life / effect.maxLife
    );

    if (effect.type === "particles") {
      updateParticleEffect(effect, delta);
    }

    if (effect.type === "flash") {
      effect.mesh.scale.setScalar(1 + progress * 2);
      effect.mesh.material.opacity = 1 - progress;
    }

    if (effect.type === "shockwave") {
      effect.mesh.scale.setScalar(
        0.1 + progress * effect.size
      );

      effect.mesh.material.opacity = 1 - progress;
    }

    if (effect.type === "laser") {
      effect.mesh.material.opacity = 1 - progress;
    }

    if (effect.life <= 0) {
      scene.remove(effect.mesh);
      disposeObject(effect.mesh);
      effects.splice(i, 1);
    }
  }
}

// ==========================================
// MAIN LOOP
// ==========================================

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.035);

  if (planetReady) {
    planet.rotation.y += delta * 0.025;

    innerLayers.coreLight.intensity =
      2.2 + Math.sin(clock.elapsedTime * 2) * 0.35;
  }

  stars.rotation.y += delta * 0.001;

  controls.update();

  updateFragments(delta);
  updateEffects(delta);

  renderer.render(scene, camera);
}

animate();

// ==========================================
// RESIZE
// ==========================================

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5)
  );
});

// ==========================================
// START
// ==========================================

async function initialize() {
  await loadEarthTexture();
  buildPlanet();
  showNotification("EARTH READY");
}

initialize();
