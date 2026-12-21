
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// ==========================================
// SOLAR DESTROY - OPTIMIZED DESTRUCTION ENGINE
// ==========================================

const game = document.getElementById("game");

const RADIUS = 2.2;
const INNER_RADIUS = 1.86;

const MAX_FRAGMENTS = 48;
const MAX_EFFECTS = 30;
const MAX_PARTICLES = 35;
const MAX_CHUNKS_PER_IMPACT = 8;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050b);

const camera = new THREE.PerspectiveCamera(
  45,
  innerWidth / innerHeight,
  0.1,
  1000
);

camera.position.set(0, 1.3, 7.5);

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
controls.maxDistance = 12;
controls.rotateSpeed = 0.65;
controls.zoomSpeed = 0.8;

// ==========================================
// LIGHTING
// ==========================================

scene.add(
  new THREE.AmbientLight(0x7185ad, 0.65)
);

const sun = new THREE.DirectionalLight(
  0xffefd7,
  3.2
);

sun.position.set(-5, 3, 6);
scene.add(sun);

const blueLight = new THREE.PointLight(
  0x176aff,
  2,
  20
);

blueLight.position.set(5, -3, -4);
scene.add(blueLight);

// ==========================================
// SPACE
// ==========================================

function createStars() {

  const positions = [];

  for (let i = 0; i < 2200; i++) {

    const radius = 40 + Math.random() * 70;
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
    size: 0.11,
    transparent: true,
    opacity: 0.85
  });

  const stars = new THREE.Points(
    geometry,
    material
  );

  scene.add(stars);

  return stars;
}

const stars = createStars();

// ==========================================
// PLANET
// ==========================================

const planet = new THREE.Group();
scene.add(planet);

const textureLoader = new THREE.TextureLoader();

const surfaceMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.95,
  metalness: 0
});

const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0x65331f,
  roughness: 0.95,
  emissive: 0x571700,
  emissiveIntensity: 0.65,
  side: THREE.DoubleSide
});

const pieces = [];
const fragments = [];
const effects = [];

let surfaceMesh = null;
let innerLayers = null;
let earthTexture = null;
let cloudTexture = null;

let planetReady = false;
let selectedWeapon = "asteroid";

// ==========================================
// ATMOSPHERE
// ==========================================

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(
    RADIUS * 1.09,
    48,
    48
  ),

  new THREE.ShaderMaterial({

    uniforms: {
      glowColor: {
        value: new THREE.Color(0x278dff)
      }
    },

    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;

      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);

        vNormal = normalize(normalMatrix * normal);
        vViewPosition = -mv.xyz;

        gl_Position = projectionMatrix * mv;
      }
    `,

    fragmentShader: `
      uniform vec3 glowColor;

      varying vec3 vNormal;
      varying vec3 vViewPosition;

      void main() {
        float intensity = pow(
          0.75 - dot(
            normalize(vNormal),
            normalize(vViewPosition)
          ),
          3.0
        );

        gl_FragColor = vec4(
          glowColor,
          clamp(intensity, 0.0, 1.0) * 0.8
        );
      }
    `,

    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  })
);

planet.add(atmosphere);

// ==========================================
// CLOUDS
// ==========================================

const clouds = new THREE.Mesh(
  new THREE.SphereGeometry(
    RADIUS * 1.007,
    48,
    48
  ),

  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  })
);

planet.add(clouds);

// ==========================================
// INNER PLANET LAYERS
// ==========================================

function createInnerLayers() {

  const mantle = new THREE.Mesh(
    new THREE.SphereGeometry(
      1.91,
      40,
      40
    ),

    new THREE.MeshStandardMaterial({
      color: 0x963b1b,
      roughness: 0.85,
      emissive: 0x481000,
      emissiveIntensity: 0.65
    })
  );

  planet.add(mantle);

  const outerCore = new THREE.Mesh(
    new THREE.SphereGeometry(
      1.48,
      40,
      40
    ),

    new THREE.MeshStandardMaterial({
      color: 0xff681c,
      roughness: 0.55,
      emissive: 0xff3000,
      emissiveIntensity: 1.5
    })
  );

  planet.add(outerCore);

  const innerCore = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.94,
      32,
      32
    ),

    new THREE.MeshStandardMaterial({
      color: 0xffc34d,
      roughness: 0.35,
      emissive: 0xff8b00,
      emissiveIntensity: 2.1
    })
  );

  planet.add(innerCore);

  const coreLight = new THREE.PointLight(
    0xff4800,
    2.5,
    7
  );

  planet.add(coreLight);

  return {
    mantle,
    outerCore,
    innerCore,
    coreLight
  };
}

// ==========================================
// TEXTURES
// ==========================================

function loadTexture(url) {

  return new Promise((resolve, reject) => {

    textureLoader.load(
      url,
      resolve,
      undefined,
      reject
    );

  });
}

async function loadTextures() {

  try {

    const [earth, cloud] = await Promise.all([
      loadTexture(
        "https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg"
      ),

      loadTexture(
        "https://threejs.org/examples/textures/planets/earth_clouds_1024.png"
      )
    ]);

    earth.colorSpace = THREE.SRGBColorSpace;
    cloud.colorSpace = THREE.SRGBColorSpace;

    earthTexture = earth;
    cloudTexture = cloud;

    surfaceMaterial.map = earthTexture;
    surfaceMaterial.needsUpdate = true;

    clouds.material.map = cloudTexture;
    clouds.material.needsUpdate = true;

  } catch (error) {

    console.warn("Texture loading failed:", error);

    showNotification("USING DEFAULT TEXTURES");

  }

  buildPlanet();
}

// ==========================================
// NOTIFICATIONS
// ==========================================

let notificationTimer;

function showNotification(message) {

  const element = document.getElementById(
    "notification"
  );

  element.textContent = message;
  element.style.opacity = "1";

  clearTimeout(notificationTimer);

  notificationTimer = setTimeout(() => {
    element.style.opacity = "0";
  }, 1600);
}

function hideLoading() {

  const loading = document.getElementById(
    "loading"
  );

  loading.style.opacity = "0";

  setTimeout(() => {
    loading.style.display = "none";
  }, 900);
}

// ==========================================
// GEOMETRY DISPOSAL
// ==========================================

function disposeObject(object) {

  object.traverse(child => {

    if (child.geometry) {
      child.geometry.dispose();
    }

    // Shared materials are deliberately preserved.
  });
}

// ==========================================
// BUILD PLANET GEOMETRY
// ==========================================

function buildPlanet() {

  if (surfaceMesh) {

    planet.remove(surfaceMesh);
    disposeObject(surfaceMesh);

    surfaceMesh = null;
  }

  pieces.length = 0;

  if (innerLayers) {

    planet.remove(innerLayers.mantle);
    planet.remove(innerLayers.outerCore);
    planet.remove(innerLayers.innerCore);
    planet.remove(innerLayers.coreLight);
  }

  innerLayers = createInnerLayers();

  // Detail 2 = 320 triangular surface cells.
  const base = new THREE.IcosahedronGeometry(
    RADIUS,
    2
  ).toNonIndexed();

  const positions = base.attributes.position;
  const uvs = base.attributes.uv;

  for (let i = 0; i < positions.count; i += 3) {

    const a = new THREE.Vector3().fromBufferAttribute(
      positions,
      i
    );

    const b = new THREE.Vector3().fromBufferAttribute(
      positions,
      i + 1
    );

    const c = new THREE.Vector3().fromBufferAttribute(
      positions,
      i + 2
    );

    const uvA = new THREE.Vector2().fromBufferAttribute(
      uvs,
      i
    );

    const uvB = new THREE.Vector2().fromBufferAttribute(
      uvs,
      i + 1
    );

    const uvC = new THREE.Vector2().fromBufferAttribute(
      uvs,
      i + 2
    );

    pieces.push({
      a,
      b,
      c,
      uvA,
      uvB,
      uvC,
      removed: false
    });
  }

  base.dispose();

  rebuildSurface();

  planetReady = true;

  hideLoading();

  showNotification("EARTH READY");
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
  const textureUVs = [];

  for (const piece of pieces) {

    if (piece.removed) continue;

    vertices.push(
      ...piece.a.toArray(),
      ...piece.b.toArray(),
      ...piece.c.toArray()
    );

    textureUVs.push(
      piece.uvA.x,
      piece.uvA.y,

      piece.uvB.x,
      piece.uvB.y,

      piece.uvC.x,
      piece.uvC.y
    );
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      vertices,
      3
    )
  );

  geometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      textureUVs,
      2
    )
  );

  geometry.computeVertexNormals();

  surfaceMesh = new THREE.Mesh(
    geometry,
    surfaceMaterial
  );

  surfaceMesh.frustumCulled = true;

  planet.add(surfaceMesh);
}

// ==========================================
// EFFECT LIMIT
// ==========================================

function addEffect(effect) {

  while (effects.length >= MAX_EFFECTS) {

    const old = effects.shift();

    if (old.mesh) {
      scene.remove(old.mesh);
      disposeObject(old.mesh);
    }
  }

  effects.push(effect);
}

// ==========================================
// PARTICLE EXPLOSION - ONE DRAW CALL
// ==========================================

function createExplosion(
  position,
  color,
  count = MAX_PARTICLES,
  power = 1
) {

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
    new THREE.Float32BufferAttribute(
      positions,
      3
    )
  );

  const material = new THREE.PointsMaterial({
    color,
    size: 0.09,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const particles = new THREE.Points(
    geometry,
    material
  );

  particles.position.copy(position);

  scene.add(particles);

  addEffect({
    type: "particles",
    mesh: particles,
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
    new THREE.SphereGeometry(
      size,
      12,
      12
    ),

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
    new THREE.SphereGeometry(
      1,
      12,
      12
    ),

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
    life: 0.65,
    maxLife: 0.65
  });
}

// ==========================================
// REMOVE OLD FRAGMENTS
// ==========================================

function enforceFragmentLimit() {

  while (fragments.length > MAX_FRAGMENTS) {

    const old = fragments.shift();

    scene.remove(old.mesh);

    disposeObject(old.mesh);
  }
}

// ==========================================
// CREATE FRAGMENT BATCH
// ==========================================

function createFragmentBatch(batch, center) {

  const outerVertices = [];
  const outerUVs = [];

  const innerVertices = [];
  const innerUVs = [];

  function worldVertex(vertex) {

    return vertex.clone()
      .applyMatrix4(planet.matrixWorld)
      .sub(center);
  }

  function addInnerTriangle(a, b, c) {

    innerVertices.push(
      ...a.toArray(),
      ...b.toArray(),
      ...c.toArray()
    );

    innerUVs.push(
      0, 0,
      1, 0,
      1, 1
    );
  }

  for (const piece of batch) {

    const a = worldVertex(piece.a);
    const b = worldVertex(piece.b);
    const c = worldVertex(piece.c);

    outerVertices.push(
      ...a.toArray(),
      ...b.toArray(),
      ...c.toArray()
    );

    outerUVs.push(
      piece.uvA.x, piece.uvA.y,
      piece.uvB.x, piece.uvB.y,
      piece.uvC.x, piece.uvC.y
    );

    const ai = worldVertex(
      piece.a.clone()
        .normalize()
        .multiplyScalar(INNER_RADIUS)
    );

    const bi = worldVertex(
      piece.b.clone()
        .normalize()
        .multiplyScalar(INNER_RADIUS)
    );

    const ci = worldVertex(
      piece.c.clone()
        .normalize()
        .multiplyScalar(INNER_RADIUS)
    );

    // Inner face
    addInnerTriangle(ai, ci, bi);

    // Side walls
    addInnerTriangle(a, b, bi);
    addInnerTriangle(a, bi, ai);

    addInnerTriangle(b, c, ci);
    addInnerTriangle(b, ci, bi);

    addInnerTriangle(c, a, ai);
    addInnerTriangle(c, ai, ci);
  }

  const group = new THREE.Group();

  group.position.copy(center);

  // Textured outer surface
  const outerGeometry = new THREE.BufferGeometry();

  outerGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      outerVertices,
      3
    )
  );

  outerGeometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      outerUVs,
      2
    )
  );

  outerGeometry.computeVertexNormals();

  const outerMesh = new THREE.Mesh(
    outerGeometry,
    surfaceMaterial
  );

  group.add(outerMesh);

  // Rocky inner surface
  const innerGeometry = new THREE.BufferGeometry();

  innerGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      innerVertices,
      3
    )
  );

  innerGeometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      innerUVs,
      2
    )
  );

  innerGeometry.computeVertexNormals();

  const innerMesh = new THREE.Mesh(
    innerGeometry,
    wallMaterial
  );

  group.add(innerMesh);

  scene.add(group);

  const direction = center.clone()
    .sub(planet.getWorldPosition(new THREE.Vector3()))
    .normalize();

  const velocity = direction.multiplyScalar(
    0.8 + Math.random() * 1.3
  );

  velocity.add(
    new THREE.Vector3(
      (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 0.5
    )
  );

  const angularVelocity = new THREE.Vector3(
    (Math.random() - 0.5) * 3,
    (Math.random() - 0.5) * 3,
    (Math.random() - 0.5) * 3
  );

  fragments.push({
    mesh: group,
    velocity,
    angularVelocity
  });

  enforceFragmentLimit();
}

// ==========================================
// REAL GEOMETRY DESTRUCTION
// ==========================================

function removePlanetPieces(
  localPoint,
  radius,
  power,
  color
) {

  if (!planetReady || !surfaceMesh) return 0;

  const normal = localPoint.clone().normalize();

  const selected = [];

  // Find affected triangles.
  for (const piece of pieces) {

    if (piece.removed) continue;

    const center = piece.a.clone()
      .add(piece.b)
      .add(piece.c)
      .divideScalar(3);

    const distance =
      normal.angleTo(center.normalize()) * RADIUS;

    if (distance < radius) {
      selected.push(piece);
    }
  }

  if (selected.length === 0) {
    showNotification("ALREADY DESTROYED");
    return 0;
  }

  planet.updateMatrixWorld(true);

  // Actually remove the triangles.
  for (const piece of selected) {
    piece.removed = true;
  }

  // Rebuild the remaining surface.
  rebuildSurface();

  // Split affected triangles into a few batches.
  const chunkCount = Math.min(
    MAX_CHUNKS_PER_IMPACT,
    selected.length
  );

  const batches = Array.from(
    { length: chunkCount },
    () => []
  );

  selected.forEach((piece, index) => {
    batches[index % chunkCount].push(piece);
  });

  // Create physical fragments.
  for (const batch of batches) {

    const center = new THREE.Vector3();

    let vertexCount = 0;

    for (const piece of batch) {

      for (const vertex of [
        piece.a,
        piece.b,
        piece.c
      ]) {

        center.add(
          vertex.clone().applyMatrix4(
            planet.matrixWorld
          )
        );

        vertexCount++;
      }
    }

    center.divideScalar(vertexCount);

    createFragmentBatch(batch, center);
  }

  // Visual impact effects.
  const worldPoint = planet.localToWorld(
    localPoint.clone()
  );

  createExplosion(
    worldPoint,
    color,
    MAX_PARTICLES,
    power
  );

  createFlash(
    worldPoint,
    color,
    0.35
  );

  createShockwave(
    worldPoint,
    color,
    radius * 2
  );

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
    .sub(
      planet.getWorldPosition(
        new THREE.Vector3()
      )
    )
    .normalize();

  const start = worldPoint.clone().add(
    direction.clone().multiplyScalar(5)
  );

  const asteroid = new THREE.Mesh(
    new THREE.IcosahedronGeometry(
      0.20,
      1
    ),

    new THREE.MeshStandardMaterial({
      color: 0x77716a,
      roughness: 1,
      flatShading: true
    })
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
    .sub(
      planet.getWorldPosition(
        new THREE.Vector3()
      )
    )
    .normalize();

  const start = worldPoint.clone().add(
    direction.multiplyScalar(5)
  );

  const geometry = new THREE.BufferGeometry()
    .setFromPoints([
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

  removePlanetPieces(
    localPoint,
    0.22,
    2,
    0x28cfff
  );

  showNotification("LASER IMPACT");
}

// ==========================================
// NUCLEAR WEAPON
// ==========================================

function fireNuke(localPoint) {

  removePlanetPieces(
    localPoint,
    0.75,
    3,
    0xff7424
  );

  showNotification("NUCLEAR DETONATION");
}

// ==========================================
// REGION WEAPON
// ==========================================

function destroyRegion(localPoint) {

  removePlanetPieces(
    localPoint,
    0.52,
    2.3,
    0xff5125
  );

  showNotification("REGIONAL DESTRUCTION");
}

// ==========================================
// DISINTEGRATION
// ==========================================

function disintegrate(localPoint) {

  removePlanetPieces(
    localPoint,
    0.95,
    3.8,
    0x40dfff
  );

  showNotification("MATTER DISINTEGRATED");
}

// ==========================================
// ATTACK
// ==========================================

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
// WEAPON SELECTION
// ==========================================

const descriptions = {

  asteroid:
    "Launch an asteroid and tear out planet pieces.",

  laser:
    "Burn through the planetary surface.",

  nuke:
    "Massive explosion with a wide destruction radius.",

  region:
    "Remove a large region of the planet.",

  disintegrate:
    "Disintegrate a large amount of matter."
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
// POINTER / RAYCASTER
// ==========================================

let pointerStart = null;

renderer.domElement.addEventListener(
  "pointerdown",
  event => {

    if (event.button !== 0) return;

    pointerStart = {
      x: event.clientX,
      y: event.clientY
    };

  }
);

renderer.domElement.addEventListener(
  "pointerup",
  event => {

    if (!pointerStart) return;

    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;

    const moved = Math.sqrt(
      dx * dx + dy * dy
    );

    pointerStart = null;

    // Ignore camera drags.
    if (moved > 7) return;

    if (!surfaceMesh) return;

    pointer.x =
      (event.clientX / innerWidth) * 2 - 1;

    pointer.y =
      -(event.clientY / innerHeight) * 2 + 1;

    raycaster.setFromCamera(
      pointer,
      camera
    );

    const hits = raycaster.intersectObject(
      surfaceMesh,
      false
    );

    if (!hits.length) return;

    const localPoint = planet.worldToLocal(
      hits[0].point.clone()
    );

    attack(localPoint);

  }
);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

// ==========================================
// FRAGMENT PHYSICS
// ==========================================

function updateFragments(delta) {

  for (const fragment of fragments) {

    // Zero gravity movement.
    fragment.mesh.position.addScaledVector(
      fragment.velocity,
      delta
    );

    // Independent rotation.
    fragment.mesh.rotation.x +=
      fragment.angularVelocity.x * delta;

    fragment.mesh.rotation.y +=
      fragment.angularVelocity.y * delta;

    fragment.mesh.rotation.z +=
      fragment.angularVelocity.z * delta;

    // Small space drag.
    fragment.velocity.multiplyScalar(
      Math.pow(0.997, delta * 60)
    );
  }
}

// ==========================================
// UPDATE PARTICLES
// ==========================================

function updateParticleEffect(effect, delta) {

  const positions =
    effect.mesh.geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {

    positions.setXYZ(
      i,

      positions.getX(i) +
        effect.velocities[i].x * delta,

      positions.getY(i) +
        effect.velocities[i].y * delta,

      positions.getZ(i) +
        effect.velocities[i].z * delta
    );

    effect.velocities[i].multiplyScalar(0.985);
  }

  positions.needsUpdate = true;

  effect.mesh.material.opacity =
    Math.max(0, effect.life / effect.maxLife);
}

// ==========================================
// EFFECT ANIMATION
// ==========================================

function updateEffects(delta) {

  for (let i = effects.length - 1; i >= 0; i--) {

    const effect = effects[i];

    // ASTEROID PROJECTILE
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
          0.40,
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

      effect.mesh.scale.setScalar(
        1 + progress * 2
      );

      effect.mesh.material.opacity =
        1 - progress;
    }

    if (effect.type === "shockwave") {

      effect.mesh.scale.setScalar(
        0.1 + progress * effect.size
      );

      effect.mesh.material.opacity =
        1 - progress;
    }

    if (effect.type === "laser") {

      effect.mesh.material.opacity =
        1 - progress;
    }

    if (effect.life <= 0) {

      scene.remove(effect.mesh);
      disposeObject(effect.mesh);

      effects.splice(i, 1);
    }
  }
}

// ==========================================
// RESTORE EARTH
// ==========================================

function restoreEarth() {

  // Remove fragments.
  for (const fragment of fragments) {

    scene.remove(fragment.mesh);
    disposeObject(fragment.mesh);
  }

  fragments.length = 0;

  // Remove active effects.
  for (const effect of effects) {

    scene.remove(effect.mesh);
    disposeObject(effect.mesh);
  }

  effects.length = 0;

  // Rebuild all surface pieces.
  buildPlanet();

  showNotification("EARTH RESTORED");
}

document.getElementById(
  "reset-button"
).addEventListener(
  "click",
  restoreEarth
);

// ==========================================
// MAIN LOOP
// ==========================================

const clock = new THREE.Clock();

function animate() {

  requestAnimationFrame(animate);

  const delta = Math.min(
    clock.getDelta(),
    0.035
  );

  if (planetReady) {

    planet.rotation.y += delta * 0.025;

    clouds.rotation.y += delta * 0.04;

    innerLayers.coreLight.intensity =
      2.5 +
      Math.sin(clock.elapsedTime * 2) * 0.35;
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

  renderer.setSize(
    innerWidth,
    innerHeight
  );

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5)
  );
});

// ==========================================
// INITIALIZATION
// ==========================================

loadTextures();
