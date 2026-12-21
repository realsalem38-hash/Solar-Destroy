
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// ============================================
// SOLAR DESTROY - DESTRUCTION ENGINE
// ============================================

const game = document.getElementById("game");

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

// ============================================
// CAMERA
// ============================================

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 3.1;
controls.maxDistance = 12;
controls.rotateSpeed = 0.65;
controls.zoomSpeed = 0.8;

// ============================================
// LIGHTS
// ============================================

scene.add(new THREE.AmbientLight(0x7185ad, 0.65));

const sun = new THREE.DirectionalLight(0xffefd7, 3.2);
sun.position.set(-5, 3, 6);
scene.add(sun);

const blueLight = new THREE.PointLight(0x176aff, 2, 20);
blueLight.position.set(5, -3, -4);
scene.add(blueLight);

// ============================================
// SPACE
// ============================================

function createStars() {
  const positions = [];

  for (let i = 0; i < 3500; i++) {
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

  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.11,
      transparent: true,
      opacity: 0.85
    })
  );

  scene.add(stars);
  return stars;
}

const stars = createStars();

// ============================================
// PLANET CONFIGURATION
// ============================================

const RADIUS = 2.2;
const planet = new THREE.Group();

scene.add(planet);

const textureLoader = new THREE.TextureLoader();

let earthTexture = null;
let cloudTexture = null;
let planetReady = false;

const pieces = [];
const fragments = [];
const effects = [];
const craters = [];

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let selectedWeapon = "asteroid";

// ============================================
// MATERIALS
// ============================================

const surfaceMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.95,
  metalness: 0
});

const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0x49372f,
  roughness: 1,
  emissive: 0x3a1308,
  emissiveIntensity: 0.45,
  side: THREE.DoubleSide
});

// ============================================
// EARTH INNER LAYERS
// ============================================

function createInnerLayers() {

  // Mantle
  const mantle = new THREE.Mesh(
    new THREE.SphereGeometry(1.91, 64, 64),
    new THREE.MeshStandardMaterial({
      color: 0x963b1b,
      roughness: 0.85,
      emissive: 0x481000,
      emissiveIntensity: 0.65
    })
  );

  planet.add(mantle);

  // Outer core
  const outerCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.48, 64, 64),
    new THREE.MeshStandardMaterial({
      color: 0xff681c,
      roughness: 0.55,
      emissive: 0xff3000,
      emissiveIntensity: 1.5
    })
  );

  planet.add(outerCore);

  // Inner core
  const innerCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.94, 48, 48),
    new THREE.MeshStandardMaterial({
      color: 0xffc34d,
      roughness: 0.35,
      emissive: 0xff8b00,
      emissiveIntensity: 2.1
    })
  );

  planet.add(innerCore);

  // Core light
  const coreLight = new THREE.PointLight(
    0xff4800,
    2.5,
    7
  );

  planet.add(coreLight);

  return { mantle, outerCore, innerCore, coreLight };
}

let innerLayers;

// ============================================
// ATMOSPHERE
// ============================================

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS * 1.09, 64, 64),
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

// ============================================
// CLOUDS
// ============================================

const clouds = new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS * 1.007, 64, 64),
  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  })
);

planet.add(clouds);

// ============================================
// TEXTURES
// ============================================

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    textureLoader.load(url, resolve, undefined, reject);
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
    showNotification("USING DEFAULT EARTH TEXTURES");
  }

  buildPlanet();
}

// ============================================
// GEOMETRY: REAL PLANET FRAGMENTS
// ============================================

function makeTriangleGeometry(vertices, uvs) {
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

  return geometry;
}

function makeSolidPiece(a, b, c, uvA, uvB, uvC) {

  const group = new THREE.Group();

  const innerRadius = RADIUS - 0.34;

  const ai = a.clone().normalize().multiplyScalar(innerRadius);
  const bi = b.clone().normalize().multiplyScalar(innerRadius);
  const ci = c.clone().normalize().multiplyScalar(innerRadius);

  // Outer textured surface
  const outerGeometry = makeTriangleGeometry(
    [
      ...a.toArray(),
      ...b.toArray(),
      ...c.toArray()
    ],
    [
      uvA.x, uvA.y,
      uvB.x, uvB.y,
      uvC.x, uvC.y
    ]
  );

  const outerMesh = new THREE.Mesh(
    outerGeometry,
    surfaceMaterial
  );

  outerMesh.userData.pieceGroup = group;
  group.add(outerMesh);

  // Inner face and side walls
  const sideVertices = [];
  const sideUVs = [];

  function addTriangle(p1, p2, p3) {
    sideVertices.push(
      ...p1.toArray(),
      ...p2.toArray(),
      ...p3.toArray()
    );

    sideUVs.push(
      0, 0,
      1, 0,
      1, 1
    );
  }

  // Inner face
  addTriangle(ai, ci, bi);

  // Three side walls
  addTriangle(a, b, bi);
  addTriangle(a, bi, ai);

  addTriangle(b, c, ci);
  addTriangle(b, ci, bi);

  addTriangle(c, a, ai);
  addTriangle(c, ai, ci);

  const sideGeometry = makeTriangleGeometry(
    sideVertices,
    sideUVs
  );

  const sideMesh = new THREE.Mesh(
    sideGeometry,
    wallMaterial
  );

  group.add(sideMesh);

  const center = a.clone()
    .add(b)
    .add(c)
    .divideScalar(3);

  group.userData.center = center;
  group.userData.removed = false;
  group.userData.outerMesh = outerMesh;

  return group;
}

// ============================================
// BUILD PLANET
// ============================================

function disposeObject(object) {
  object.traverse(child => {
    if (child.geometry) child.geometry.dispose();

    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach(m => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}

function buildPlanet() {

  // Remove old geometry
  for (const piece of pieces) {
    planet.remove(piece);
    disposeObject(piece);
  }

  pieces.length = 0;

  if (innerLayers) {
    planet.remove(innerLayers.mantle);
    planet.remove(innerLayers.outerCore);
    planet.remove(innerLayers.innerCore);
    planet.remove(innerLayers.coreLight);
  }

  innerLayers = createInnerLayers();

  // 320 independent triangular surface pieces
  const base = new THREE.IcosahedronGeometry(
    RADIUS,
    3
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

    const piece = makeSolidPiece(
      a, b, c,
      uvA, uvB, uvC
    );

    planet.add(piece);
    pieces.push(piece);
  }

  base.dispose();

  planetReady = true;

  hideLoading();

  showNotification("EARTH GEOMETRY INITIALIZED");
}

// ============================================
// NOTIFICATIONS
// ============================================

let notificationTimer;

function showNotification(message) {
  const element = document.getElementById("notification");

  element.textContent = message;
  element.style.opacity = "1";

  clearTimeout(notificationTimer);

  notificationTimer = setTimeout(() => {
    element.style.opacity = "0";
  }, 1600);
}

function hideLoading() {
  const loading = document.getElementById("loading");

  loading.style.opacity = "0";

  setTimeout(() => {
    loading.style.display = "none";
  }, 900);
}

// ============================================
// WEAPON SELECTION
// ============================================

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

// ============================================
// EXPLOSION
// ============================================

function createExplosion(position, color, count = 65, power = 1) {

  const group = new THREE.Group();
  group.position.copy(position);

  scene.add(group);

  const particles = [];

  for (let i = 0; i < count; i++) {

    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(
        0.025 + Math.random() * 0.045,
        0
      ),
      new THREE.MeshBasicMaterial({
        color
      })
    );

    group.add(mesh);

    const velocity = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).normalize().multiplyScalar(
      (0.5 + Math.random() * 2.5) * power
    );

    particles.push({ mesh, velocity });
  }

  effects.push({
    type: "explosion",
    group,
    particles,
    life: 1.5,
    maxLife: 1.5
  });
}

function createFlash(position, color, size) {

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(size, 24, 24),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  mesh.position.copy(position);
  scene.add(mesh);

  effects.push({
    type: "flash",
    mesh,
    life: 0.4,
    maxLife: 0.4
  });
}

function createShockwave(position, color, size) {

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 32),
    new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    })
  );

  mesh.position.copy(position);
  mesh.scale.setScalar(0.1);

  scene.add(mesh);

  effects.push({
    type: "shockwave",
    mesh,
    size,
    life: 0.9,
    maxLife: 0.9
  });
}

// ============================================
// REMOVE ACTUAL GEOMETRY
// ============================================

function removePlanetPieces(localPoint, radius, power, color) {

  if (!planetReady) return 0;

  const normal = localPoint.clone().normalize();

  const selected = [];

  for (const piece of pieces) {

    if (piece.userData.removed) continue;

    const direction = piece.userData.center.clone().normalize();

    const angle = normal.angleTo(direction);

    const distance = angle * RADIUS;

    if (distance < radius) {
      selected.push({
        piece,
        distance
      });
    }
  }

  let removedCount = 0;

  for (const item of selected) {

    const piece = item.piece;

    piece.userData.removed = true;

    planet.updateMatrixWorld(true);

    // Preserve world transform when detaching.
    piece.updateWorldMatrix(true, true);

    const worldPosition = new THREE.Vector3();
    const worldQuaternion = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();

    piece.matrixWorld.decompose(
      worldPosition,
      worldQuaternion,
      worldScale
    );

    planet.remove(piece);
    scene.add(piece);

    piece.position.copy(worldPosition);
    piece.quaternion.copy(worldQuaternion);
    piece.scale.copy(worldScale);

    // Physics in zero gravity.
    const direction = worldPosition.clone()
      .sub(planet.getWorldPosition(new THREE.Vector3()))
      .normalize();

    const random = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).multiplyScalar(0.65);

    const velocity = direction.multiplyScalar(
      power * (0.7 + Math.random() * 0.7)
    ).add(random);

    const angularVelocity = new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 4
    );

    fragments.push({
      mesh: piece,
      velocity,
      angularVelocity,
      life: 100000
    });

    removedCount++;
  }

  if (removedCount > 0) {
    const worldPoint = planet.localToWorld(
      localPoint.clone()
    );

    createExplosion(
      worldPoint,
      color,
      Math.min(removedCount * 2, 140),
      1.2
    );

    createFlash(worldPoint, color, 0.65);
    createShockwave(worldPoint, color, radius * 2.2);
  }

  return removedCount;
}

// ============================================
// WEAPONS
// ============================================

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
    new THREE.IcosahedronGeometry(0.22, 2),
    new THREE.MeshStandardMaterial({
      color: 0x77716a,
      roughness: 1,
      flatShading: true
    })
  );

  asteroid.position.copy(start);

  const light = new THREE.PointLight(0xff6b20, 3, 2);
  asteroid.add(light);

  scene.add(asteroid);

  effects.push({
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

  effects.push({
    type: "laser",
    mesh: beam,
    life: 0.25,
    maxLife: 0.25
  });

  createFlash(worldPoint, 0x27eaff, 0.4);

  removePlanetPieces(
    localPoint,
    0.20,
    2.2,
    0x28cfff
  );

  showNotification("LASER IMPACT");
}

function fireNuke(localPoint) {

  removePlanetPieces(
    localPoint,
    0.78,
    3.2,
    0xff7424
  );

  showNotification("NUCLEAR DETONATION");
}

function destroyRegion(localPoint) {

  removePlanetPieces(
    localPoint,
    0.53,
    2.3,
    0xff5125
  );

  showNotification("REGIONAL DESTRUCTION");
}

function disintegrate(localPoint) {

  removePlanetPieces(
    localPoint,
    0.95,
    3.8,
    0x40dfff
  );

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

// ============================================
// POINTER INPUT
// ============================================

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

  // A drag rotates the camera, it is not an attack.
  if (moved > 7) return;

  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  // Only the remaining planet surface can be attacked.
  const surfaceMeshes = [];

  for (const piece of pieces) {
    if (!piece.userData.removed) {
      surfaceMeshes.push(piece.userData.outerMesh);
    }
  }

  const hits = raycaster.intersectObjects(
    surfaceMeshes,
    false
  );

  if (hits.length === 0) return;

  const localPoint = planet.worldToLocal(
    hits[0].point.clone()
  );

  attack(localPoint);
});

// ============================================
// FRAGMENT PHYSICS
// ============================================

function updateFragments(delta) {

  for (let i = fragments.length - 1; i >= 0; i--) {

    const fragment = fragments[i];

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

    // Slightly reduce speed, without gravity.
    fragment.velocity.multiplyScalar(
      Math.pow(0.995, delta * 60)
    );
  }
}

// ============================================
// EFFECT ANIMATION
// ============================================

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
          0.38,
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

    if (effect.type === "explosion") {

      for (const particle of effect.particles) {

        particle.mesh.position.addScaledVector(
          particle.velocity,
          delta
        );

        particle.velocity.multiplyScalar(0.985);
        particle.mesh.scale.setScalar(1 - progress);
      }
    }

    if (effect.type === "flash") {

      effect.mesh.scale.setScalar(
        1 + progress * 2
      );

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

      if (effect.group) {
        scene.remove(effect.group);
        disposeObject(effect.group);
      }

      if (effect.mesh) {
        scene.remove(effect.mesh);
        disposeObject(effect.mesh);
      }

      effects.splice(i, 1);
    }
  }
}

// ============================================
// RESTORE EARTH
// ============================================

document.getElementById("reset-button").addEventListener(
  "click",
  () => {

    // Remove all detached fragments.
    for (const fragment of fragments) {
      scene.remove(fragment.mesh);
      disposeObject(fragment.mesh);
    }

    fragments.length = 0;

    // Remove all active effects.
    for (const effect of effects) {

      if (effect.group) {
        scene.remove(effect.group);
        disposeObject(effect.group);
      }

      if (effect.mesh) {
        scene.remove(effect.mesh);
        disposeObject(effect.mesh);
      }
    }

    effects.length = 0;

    // Rebuild every surface piece.
    buildPlanet();

    showNotification("EARTH RESTORED");
  }
);

// ============================================
// MAIN LOOP
// ============================================

const clock = new THREE.Clock();

function animate() {

  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.04);

  if (planetReady) {
    planet.rotation.y += delta * 0.025;
    clouds.rotation.y += delta * 0.04;
    innerLayers.coreLight.intensity =
      2.5 + Math.sin(clock.elapsedTime * 2) * 0.35;
  }

  stars.rotation.y += delta * 0.001;

  controls.update();

  updateFragments(delta);
  updateEffects(delta);

  renderer.render(scene, camera);
}

animate();

// ============================================
// RESIZE
// ============================================

window.addEventListener("resize", () => {

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5)
  );
});

// ============================================
// INITIALIZATION
// ============================================

loadTextures();
