import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js";

const canvas = document.querySelector("#game");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#start");
const scoreEl = document.querySelector("#score");
const comboEl = document.querySelector("#combo");
const boostEl = document.querySelector("#boost");
const objectiveEl = document.querySelector("#objective");

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x02030c, 15, 120);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 6, 14);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x03040c);

const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.enableZoom = false;
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2.1;
controls.target.set(0, 2, 0);

const ambient = new THREE.AmbientLight(0x6ba3ff, 0.6);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(8, 12, 6);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x4be1ff, 0.8);
rimLight.position.set(-10, 6, -8);
scene.add(rimLight);

const platformMaterial = new THREE.MeshStandardMaterial({
  color: 0x0d1b3d,
  roughness: 0.3,
  metalness: 0.6,
  emissive: 0x082144,
});

const platform = new THREE.Mesh(new THREE.BoxGeometry(28, 1, 140), platformMaterial);
platform.position.set(0, -0.5, 0);
scene.add(platform);

const grid = new THREE.GridHelper(26, 20, 0x2c50a6, 0x0b1a33);
grid.position.y = 0.01;
scene.add(grid);

const playerMaterial = new THREE.MeshStandardMaterial({
  color: 0x63f3ff,
  roughness: 0.1,
  metalness: 0.9,
  emissive: 0x0b4455,
});
const player = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 32), playerMaterial);
player.position.set(0, 1.1, 8);
scene.add(player);

const trail = new THREE.Mesh(
  new THREE.CylinderGeometry(0.15, 0.6, 5, 16, 1, true),
  new THREE.MeshStandardMaterial({
    color: 0x46d7ff,
    transparent: true,
    opacity: 0.4,
    emissive: 0x127ea3,
    side: THREE.DoubleSide,
  })
);
trail.rotation.x = Math.PI / 2;
trail.position.set(0, 1.1, 10.5);
scene.add(trail);

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(120, 32, 32),
  new THREE.MeshBasicMaterial({
    color: 0x050713,
    side: THREE.BackSide,
  })
);
scene.add(skyDome);

const stars = new THREE.Points(
  new THREE.BufferGeometry(),
  new THREE.PointsMaterial({ color: 0x7fd4ff, size: 0.5 })
);
const starPositions = [];
for (let i = 0; i < 800; i += 1) {
  starPositions.push(
    (Math.random() - 0.5) * 200,
    Math.random() * 120,
    (Math.random() - 0.5) * 200
  );
}
stars.geometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(starPositions, 3)
);
scene.add(stars);

const laneLimits = 10;
const keys = new Set();
let velocity = new THREE.Vector3();
let targetVelocity = new THREE.Vector3();
let grounded = true;
let distance = 0;
let score = 0;
let combo = 1;
let boost = 100;
let playing = false;

const energyCores = [];
const drones = [];
const obstacles = [];

const coreMaterial = new THREE.MeshStandardMaterial({
  color: 0xffe66b,
  emissive: 0xffb400,
  roughness: 0.2,
  metalness: 0.7,
});

const droneMaterial = new THREE.MeshStandardMaterial({
  color: 0xff6b6b,
  emissive: 0x5a1010,
  roughness: 0.4,
  metalness: 0.7,
});

function spawnCore(z) {
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), coreMaterial);
  core.position.set((Math.random() - 0.5) * laneLimits, 1.4 + Math.random(), z);
  scene.add(core);
  energyCores.push(core);
}

function spawnDrone(z) {
  const drone = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.2), droneMaterial);
  drone.position.set((Math.random() - 0.5) * laneLimits, 1.5, z);
  scene.add(drone);
  drones.push(drone);
}

function spawnObstacle(z) {
  const obstacle = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.7, 0.2, 80, 12),
    new THREE.MeshStandardMaterial({
      color: 0x3cf4ff,
      emissive: 0x0a2f45,
      roughness: 0.2,
      metalness: 0.8,
    })
  );
  obstacle.position.set((Math.random() - 0.5) * laneLimits, 1.2, z);
  scene.add(obstacle);
  obstacles.push(obstacle);
}

for (let i = 0; i < 14; i += 1) {
  spawnCore(-i * 12 - 8);
  if (i % 3 === 0) spawnDrone(-i * 15 - 20);
  if (i % 4 === 0) spawnObstacle(-i * 18 - 30);
}

function resetGame() {
  player.position.set(0, 1.1, 8);
  velocity.set(0, 0, 0);
  grounded = true;
  distance = 0;
  score = 0;
  combo = 1;
  boost = 100;
  playing = true;
  objectiveEl.textContent = "Reach 2500m and harvest 8 energy cores.";
}

function updateUI() {
  scoreEl.textContent = score.toString().padStart(5, "0");
  comboEl.textContent = `x${combo}`;
  boostEl.textContent = `${boost.toFixed(0)}%`;
}

function handleInput(delta) {
  const moveSpeed = 9;
  targetVelocity.set(0, velocity.y, 0);

  if (keys.has("KeyA") || keys.has("ArrowLeft")) targetVelocity.x = -moveSpeed;
  if (keys.has("KeyD") || keys.has("ArrowRight")) targetVelocity.x = moveSpeed;
  if (keys.has("KeyW") || keys.has("ArrowUp")) targetVelocity.z = -moveSpeed;
  if (keys.has("KeyS") || keys.has("ArrowDown")) targetVelocity.z = moveSpeed;

  velocity.x = THREE.MathUtils.lerp(velocity.x, targetVelocity.x, delta * 6);
  velocity.z = THREE.MathUtils.lerp(velocity.z, targetVelocity.z, delta * 6);

  if ((keys.has("Space") || keys.has("KeyQ")) && grounded) {
    velocity.y = 7.5;
    grounded = false;
  }

  if (keys.has("ShiftLeft") && boost > 0) {
    boost = Math.max(0, boost - delta * 18);
    velocity.z -= 4;
  } else {
    boost = Math.min(100, boost + delta * 10);
  }

  velocity.y -= delta * 16;
}

function clampPlayer() {
  player.position.x = THREE.MathUtils.clamp(player.position.x, -laneLimits, laneLimits);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -20, 16);
  if (player.position.y <= 1.1) {
    player.position.y = 1.1;
    velocity.y = 0;
    grounded = true;
  }
}

function updateEntities(delta) {
  energyCores.forEach((core) => {
    core.rotation.x += delta * 1.5;
    core.rotation.y += delta * 1.2;
    if (core.position.z > 16) {
      core.position.z -= 180;
      core.position.x = (Math.random() - 0.5) * laneLimits;
    }
  });

  drones.forEach((drone) => {
    drone.rotation.y += delta * 1.8;
    drone.position.x += Math.sin(Date.now() * 0.001 + drone.position.z) * delta * 2;
    if (drone.position.z > 16) {
      drone.position.z -= 200;
      drone.position.x = (Math.random() - 0.5) * laneLimits;
    }
  });

  obstacles.forEach((obstacle) => {
    obstacle.rotation.x += delta * 1.2;
    obstacle.rotation.y += delta * 1.4;
    if (obstacle.position.z > 16) {
      obstacle.position.z -= 210;
      obstacle.position.x = (Math.random() - 0.5) * laneLimits;
    }
  });
}

function checkCollisions() {
  energyCores.forEach((core) => {
    if (core.position.distanceTo(player.position) < 1.1) {
      core.position.z -= 160;
      core.position.x = (Math.random() - 0.5) * laneLimits;
      score += 120 * combo;
      combo = Math.min(12, combo + 1);
      objectiveEl.textContent = "Energy core secured. Chain the next one!";
    }
  });

  drones.forEach((drone) => {
    if (drone.position.distanceTo(player.position) < 1.3) {
      combo = 1;
      score = Math.max(0, score - 180);
      objectiveEl.textContent = "Shield hit. Stabilize and keep moving.";
    }
  });

  obstacles.forEach((obstacle) => {
    if (obstacle.position.distanceTo(player.position) < 1.25) {
      combo = 1;
      score = Math.max(0, score - 140);
      objectiveEl.textContent = "Rift turbulence detected. Adjust trajectory.";
    }
  });
}

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (!playing) {
    controls.update();
    renderer.render(scene, camera);
    return;
  }

  handleInput(delta);
  player.position.addScaledVector(velocity, delta);
  clampPlayer();

  energyCores.forEach((core) => (core.position.z += delta * 20));
  drones.forEach((drone) => (drone.position.z += delta * 22));
  obstacles.forEach((obstacle) => (obstacle.position.z += delta * 24));

  distance += delta * 28;
  score += delta * 12 * combo;
  if (distance > 2500) {
    objectiveEl.textContent = "Extraction window open. You made it!";
  }

  updateEntities(delta);
  checkCollisions();
  updateUI();

  camera.position.lerp(
    new THREE.Vector3(player.position.x * 0.6, 6.5, player.position.z + 14),
    delta * 2
  );
  controls.target.lerp(
    new THREE.Vector3(player.position.x * 0.4, 2.3, player.position.z - 2),
    delta * 2.4
  );
  controls.update();

  trail.position.set(player.position.x, player.position.y, player.position.z + 4);

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (event) => {
  keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

startButton.addEventListener("click", () => {
  overlay.classList.add("hidden");
  resetGame();
});

animate(performance.now());
