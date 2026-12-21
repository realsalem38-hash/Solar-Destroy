
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// ==========================================
// PLANET SMASH - MAIN ENGINE
// ==========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050b);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

camera.position.set(0, 1.5, 7.5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

document.getElementById("game").appendChild(renderer.domElement);

// ==========================================
// CAMERA
// ==========================================

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 3.3;
controls.maxDistance = 12;
controls.enablePan = false;
controls.rotateSpeed = 0.65;
controls.zoomSpeed = 0.8;

// ==========================================
// LIGHTING
// ==========================================

scene.add(new THREE.AmbientLight(0x7185ad, 0.65));

const sun = new THREE.DirectionalLight(0xfff0d4, 3.2);
sun.position.set(-5, 3, 6);
scene.add(sun);

const blueLight = new THREE.PointLight(0x176aff, 2, 15);
blueLight.position.set(5, -3, -4);
scene.add(blueLight);

// ==========================================
// STARS
// ==========================================

function createStars() {
  const count = 3500;
  const positions = [];

  for (let i = 0; i < count; i++) {
    const radius = 40 + Math.random() * 80;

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
    size: 0.12,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true
  });

  const stars = new THREE.Points(geometry, material);
  scene.add(stars);

  return stars;
}

const stars = createStars();

// ==========================================
// EARTH
// ==========================================

const earthGroup = new THREE.Group();
scene.add(earthGroup);

const earthRadius = 2.2;

const textureLoader = new THREE.TextureLoader();

const earth = new THREE.Mesh(
  new THREE.SphereGeometry(earthRadius, 128, 128),
  new THREE.MeshStandardMaterial({
    color: 0xaaaaaa,
    roughness: 1,
    metalness: 0
  })
);

earthGroup.add(earth);

const cloudMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.28,
  depthWrite: false
});

const clouds = new THREE.Mesh(
  new THREE.SphereGeometry(earthRadius * 1.006, 96, 96),
  cloudMaterial
);

earthGroup.add(clouds);

// ==========================================
// ATMOSPHERE
// ==========================================

const atmosphereMaterial = new THREE.ShaderMaterial({
  uniforms: {
    glowColor: {
      value: new THREE.Color(0x238bff)
    }
  },

  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;

    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

      vNormal = normalize(normalMatrix * normal);
      vViewPosition = -mvPosition.xyz;

      gl_Position = projectionMatrix * mvPosition;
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
});

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(earthRadius * 1.09, 96, 96),
  atmosphereMaterial
);

earthGroup.add(atmosphere);

// ==========================================
// LOAD EARTH TEXTURES
// ==========================================

async function loadEarthTextures() {
  const urls = {
    map: "https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg",
    normal: "https://threejs.org/examples/textures/planets/earth_normal_2048.jpg",
    specular: "https://threejs.org/examples/textures/planets/earth_specular_2048.jpg",
    cloud: "https://threejs.org/examples/textures/planets/earth_clouds_1024.png"
  };

  const load = url => new Promise((resolve, reject) => {
    textureLoader.load(url, resolve, undefined, reject);
  });

  try {
    const [map, normal, specular, cloud] = await Promise.all(
      Object.values(urls).map(load)
    );

    map.colorSpace = THREE.SRGBColorSpace;
    cloud.colorSpace = THREE.SRGBColorSpace;

    earth.material.map = map;
    earth.material.normalMap = normal;
    earth.material.normalScale.set(0.7, 0.7);
    earth.material.roughnessMap = specular;
    earth.material.roughness = 0.85;
    earth.material.needsUpdate = true;

    cloudMaterial.map = cloud;
    cloudMaterial.needsUpdate = true;

  } catch (error) {
    console.warn("Earth textures could not be loaded:", error);
    showNotification("TEXTURE LOAD FAILED");
  }

  hideLoading();
}

function hideLoading() {
  const loading = document.getElementById("loading");

  loading.style.opacity = "0";

  setTimeout(() => {
    loading.style.display = "none";
  }, 900);
}

loadEarthTextures();

// ==========================================
// GAME STATE
// ==========================================

let selectedWeapon = "asteroid";
let integrity = 100;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const effects = [];
const craters = [];

const weaponDescriptions = {
  asteroid: "Launch an asteroid at Earth.",
  laser: "Fire a powerful energy laser.",
  nuke: "Detonate a massive nuclear bomb.",
  region: "Destroy a large surface region.",
  disintegrate: "Disintegrate part of the planet."
};

const weaponButtons = document.querySelectorAll(".weapon");

weaponButtons.forEach(button => {
  button.addEventListener("click", () => {
    weaponButtons.forEach(b => b.classList.remove("active"));

    button.classList.add("active");

    selectedWeapon = button.dataset.weapon;

    document.getElementById("weapon-description").textContent =
      weaponDescriptions[selectedWeapon];
  });
});

// ==========================================
// NOTIFICATIONS
// ==========================================

let notificationTimer;

function showNotification(message) {
  const element = document.getElementById("notification");

  element.textContent = message;
  element.style.opacity = "1";

  clearTimeout(notificationTimer);

  notificationTimer = setTimeout(() => {
    element.style.opacity = "0";
  }, 1700);
}

// ==========================================
// PLANET DAMAGE
// ==========================================

function updateIntegrity(amount) {
  integrity = Math.max(0, integrity - amount);

  document.getElementById("health-fill").style.width =
    integrity + "%";

  document.getElementById("health-value").textContent =
    Math.round(integrity) + "%";

  if (integrity <= 0) {
    showNotification("EARTH CRITICAL FAILURE");
  }
}

// ==========================================
// SURFACE CRATERS
// ==========================================

function createCrater(localPoint, size = 0.12) {
  const normal = localPoint.clone().normalize();

  const crater = new THREE.Group();

  crater.position.copy(normal.clone().multiplyScalar(
    earthRadius * 1.002
  ));

  crater.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    normal
  );

  const disk = new THREE.Mesh(
    new THREE.CircleGeometry(size, 32),
    new THREE.MeshBasicMaterial({
      color: 0x090b10,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    })
  );

  disk.rotation.x = 0;
  crater.add(disk);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(size * 0.86, size * 0.07, 8, 40),
    new THREE.MeshBasicMaterial({
      color: 0x77716b,
      transparent: true,
      opacity: 0.75
    })
  );

  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.002;
  crater.add(rim);

  earth.add(crater);
  craters.push(crater);

  return crater;
}

// ==========================================
// PARTICLE EXPLOSIONS
// ==========================================

function createExplosion(position, color = 0xff6b24, amount = 70, power = 1) {
  const group = new THREE.Group();

  group.position.copy(position);
  scene.add(group);

  const particles = [];

  for (let i = 0; i < amount; i++) {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(
        0.015 + Math.random() * 0.045,
        0
      ),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(
          0.65 + Math.random() * 0.8
        )
      })
    );

    mesh.position.set(0, 0, 0);
    group.add(mesh);

    const direction = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1
    ).normalize();

    particles.push({
      mesh,
      velocity: direction.multiplyScalar(
        (0.6 + Math.random() * 2.5) * power
      )
    });
  }

  effects.push({
    type: "particles",
    group,
    particles,
    life: 1.6,
    maxLife: 1.6
  });

  return group;
}

// ==========================================
// EXPLOSION FLASH
// ==========================================

function createFlash(position, color = 0xffaa33, size = 0.8) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(size, 24, 24),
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

  effects.push({
    type: "flash",
    mesh,
    life: 0.45,
    maxLife: 0.45
  });
}

// ==========================================
// SHOCKWAVE
// ==========================================

function createShockwave(position, color = 0xff9b42, size = 2) {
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
    targetSize: size,
    life: 1,
    maxLife: 1
  });
}

// ==========================================
// ASTEROID
// ==========================================

function launchAsteroid(target) {
  const worldTarget = earth.localToWorld(target.clone());

  const normal = target.clone().normalize();

  const start = worldTarget.clone().add(
    normal.clone().multiplyScalar(5)
  );

  const asteroid = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.22, 2),
    new THREE.MeshStandardMaterial({
      color: 0x68635c,
      roughness: 1,
      flatShading: true
    })
  );

  asteroid.position.copy(start);
  scene.add(asteroid);

  const light = new THREE.PointLight(0xff6b20, 3, 2);
  asteroid.add(light);

  effects.push({
    type: "asteroid",
    mesh: asteroid,
    start,
    target: worldTarget,
    elapsed: 0,
    duration: 0.65,
    localTarget: target.clone()
  });

  showNotification("ASTEROID INCOMING");
}

function impactAsteroid(effect) {
  const target = effect.target;

  createExplosion(target, 0xff772e, 90, 1.2);
  createFlash(target, 0xffbb65, 0.7);
  createShockwave(target, 0xffa04a, 1.7);

  createCrater(effect.localTarget, 0.17);

  updateIntegrity(7);

  showNotification("ASTEROID IMPACT");
}

// ==========================================
// LASER
// ==========================================

function fireLaser(localPoint) {
  const target = earth.localToWorld(localPoint.clone());

  const normal = target.clone().sub(earth.getWorldPosition(
    new THREE.Vector3()
  )).normalize();

  const start = target.clone().add(
    normal.clone().multiplyScalar(5)
  );

  const geometry = new THREE.BufferGeometry().setFromPoints([
    start,
    target
  ]);

  const beam = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({
      color: 0x38eaff,
      transparent: true,
      opacity: 1
    })
  );

  scene.add(beam);

  const glow = new THREE.PointLight(0x29dfff, 8, 5);
  glow.position.copy(target);
  scene.add(glow);

  createFlash(target, 0x24dfff, 0.4);
  createExplosion(target, 0x22cfff, 35, 0.5);

  createCrater(localPoint, 0.085);

  updateIntegrity(3);

  effects.push({
    type: "laser",
    mesh: beam,
    glow,
    life: 0.22,
    maxLife: 0.22
  });

  showNotification("ENERGY LASER FIRED");
}

// ==========================================
// NUCLEAR BOMB
// ==========================================

function detonateNuke(localPoint) {
  const target = earth.localToWorld(localPoint.clone());

  createFlash(target, 0xffe5a0, 1.5);
  createExplosion(target, 0xff7b22, 180, 2);
  createShockwave(target, 0xff9c32, 3.2);

  createCrater(localPoint, 0.32);

  for (let i = 0; i < 9; i++) {
    const randomDirection = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1
    ).normalize();

    const point = localPoint.clone().add(
      randomDirection.multiplyScalar(0.18)
    ).normalize().multiplyScalar(earthRadius);

    createCrater(point, 0.06 + Math.random() * 0.07);
  }

  updateIntegrity(18);

  showNotification("NUCLEAR DETONATION");
}

// ==========================================
// REGIONAL DESTRUCTION
// ==========================================

function destroyRegion(localPoint) {
  createCrater(localPoint, 0.28);

  const normal = localPoint.clone().normalize();

  const right = new THREE.Vector3()
    .crossVectors(normal, new THREE.Vector3(0, 1, 0))
    .normalize();

  if (right.length() < 0.1) {
    right.set(1, 0, 0);
  }

  const up = new THREE.Vector3()
    .crossVectors(right, normal)
    .normalize();

  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const distance = 0.12 + Math.random() * 0.38;

    const point = normal.clone()
      .add(right.clone().multiplyScalar(Math.cos(a) * distance))
      .add(up.clone().multiplyScalar(Math.sin(a) * distance))
      .normalize()
      .multiplyScalar(earthRadius);

    createCrater(point, 0.045 + Math.random() * 0.06);
  }

  const target = earth.localToWorld(localPoint.clone());

  createExplosion(target, 0xff632c, 90, 1.1);
  createShockwave(target, 0xff6622, 2.3);

  updateIntegrity(12);

  showNotification("REGIONAL DESTRUCTION");
}

// ==========================================
// DISINTEGRATION
// ==========================================

function disintegrate(localPoint) {
  const target = earth.localToWorld(localPoint.clone());

  const normal = localPoint.clone().normalize();

  for (let i = 0; i < 60; i++) {
    const point = localPoint.clone()
      .add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 0.6
      ))
      .normalize();

    const worldPoint = earth.localToWorld(
      point.clone().multiplyScalar(earthRadius * 1.01)
    );

    const fragment = new THREE.Mesh(
      new THREE.TetrahedronGeometry(
        0.025 + Math.random() * 0.07
      ),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
          0.52 + Math.random() * 0.12,
          0.7,
          0.35 + Math.random() * 0.3
        ),
        emissive: 0x073c6c,
        emissiveIntensity: 1
      })
    );

    fragment.position.copy(worldPoint);
    scene.add(fragment);

    const direction = normal.clone().add(
      new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      )
    ).normalize();

    effects.push({
      type: "fragment",
      mesh: fragment,
      velocity: direction.multiplyScalar(
        0.7 + Math.random() * 2.5
      ),
      life: 2 + Math.random() * 2,
      maxLife: 4
    });
  }

  createFlash(target, 0x41dfff, 0.9);
  createExplosion(target, 0x39baff, 90, 1.4);

  createCrater(localPoint, 0.2);

  updateIntegrity(15);

  showNotification("MATTER DISINTEGRATED");
}

// ==========================================
// ATTACK DISPATCHER
// ==========================================

function attack(localPoint) {
  if (integrity <= 0) {
    showNotification("RESET EARTH FIRST");
    return;
  }

  switch (selectedWeapon) {
    case "asteroid":
      launchAsteroid(localPoint);
      break;

    case "laser":
      fireLaser(localPoint);
      break;

    case "nuke":
      detonateNuke(localPoint);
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
// POINTER / TOUCH ATTACK
// ==========================================

renderer.domElement.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;

  // Ignore interaction while a two-finger gesture is active.
  if (event.pointerType === "touch" &&
      renderer.domElement.dataset.multitouch === "true") {
    return;
  }

  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObject(earth, false);

  if (hits.length > 0) {
    attack(hits[0].point.clone().applyMatrix4(
      new THREE.Matrix4().copy(earth.matrixWorld).invert()
    ));
  }
});

// Track multi-touch so camera gestures don't accidentally fire weapons.
renderer.domElement.addEventListener("pointerdown", () => {
  if (renderer.domElement.ownerDocument &&
      (renderer.domElement.dataset.multitouch === "true")) return;
});

renderer.domElement.addEventListener("touchstart", event => {
  renderer.domElement.dataset.multitouch =
    event.touches.length > 1 ? "true" : "false";
}, { passive: true });

renderer.domElement.addEventListener("touchend", event => {
  renderer.domElement.dataset.multitouch =
    event.touches.length > 1 ? "true" : "false";
}, { passive: true });

// ==========================================
// RESET PLANET
// ==========================================

document.getElementById("reset-button").addEventListener("click", () => {
  integrity = 100;

  document.getElementById("health-fill").style.width = "100%";
  document.getElementById("health-value").textContent = "100%";

  for (const crater of craters) {
    earth.remove(crater);
    crater.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();

      if (obj.material) {
        obj.material.dispose();
      }
    });
  }

  craters.length = 0;

  for (const effect of effects) {
    if (effect.mesh) {
      scene.remove(effect.mesh);

      if (effect.mesh.geometry) effect.mesh.geometry.dispose();

      if (effect.mesh.material) {
        if (Array.isArray(effect.mesh.material)) {
          effect.mesh.material.forEach(m => m.dispose());
        } else {
          effect.mesh.material.dispose();
        }
      }
    }

    if (effect.glow) scene.remove(effect.glow);
    if (effect.group) {
      scene.remove(effect.group);

      effect.group.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    }
  }

  effects.length = 0;

  showNotification("EARTH RESTORED");
});

// ==========================================
// EFFECT UPDATE
// ==========================================

const clock = new THREE.Clock();

function updateEffects(delta) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];

    if (effect.type === "asteroid") {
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
        impactAsteroid(effect);
        scene.remove(effect.mesh);
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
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
      const scale = 0.1 + progress * effect.targetSize;

      effect.mesh.scale.setScalar(scale);
      effect.mesh.material.opacity = 1 - progress;
      effect.mesh.rotation.x += delta;
    }

    if (effect.type === "laser") {
      effect.mesh.material.opacity = 1 - progress;
      effect.glow.intensity = 8 * (1 - progress);
    }

    if (effect.type === "fragment") {
      effect.mesh.position.addScaledVector(
        effect.velocity,
        delta
      );

      effect.velocity.multiplyScalar(0.985);
      effect.mesh.rotation.x += delta * 3;
      effect.mesh.rotation.z += delta * 2;

      effect.mesh.scale.setScalar(
        Math.max(0.001, 1 - progress)
      );
    }

    if (effect.life <= 0) {
      if (effect.group) {
        scene.remove(effect.group);

        effect.group.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();

          if (obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach(m => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
      }

      if (effect.mesh) {
        scene.remove(effect.mesh);

        if (effect.mesh.geometry) effect.mesh.geometry.dispose();

        if (effect.mesh.material) {
          if (Array.isArray(effect.mesh.material)) {
            effect.mesh.material.forEach(m => m.dispose());
          } else {
            effect.mesh.material.dispose();
          }
        }
      }

      if (effect.glow) {
        scene.remove(effect.glow);
      }

      effects.splice(i, 1);
    }
  }
}

// ==========================================
// MAIN LOOP
// ==========================================

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  // Planet rotation
  earth.rotation.y += delta * 0.035;
  clouds.rotation.y += delta * 0.045;

  // Camera
  controls.update();

  // Space
  stars.rotation.y += delta * 0.001;

  // Destruction
  updateEffects(delta);

  renderer.render(scene, camera);
}

animate();

// ==========================================
// RESIZE
// ==========================================

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.7)
  );
});
