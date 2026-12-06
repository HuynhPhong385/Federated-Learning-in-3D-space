import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Minimal FileReader polyfill for GLTFExporter binary export in Node.js.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    result = null;
    onloadend = null;

    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        if (typeof this.onloadend === 'function') {
          this.onloadend();
        }
      });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = path.resolve(__dirname, '../public/models');

function createMaterial(color, { metalness = 0.35, roughness = 0.45, emissive = 0x000000, emissiveIntensity = 0 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive,
    emissiveIntensity,
  });
}

function addBox(parent, size, pos, material, rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, rTop, rBot, height, segs, pos, material, rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, height, segs), material);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  parent.add(mesh);
  return mesh;
}

/**
 * Center X/Z at 0 and snap the bottom of the bounding box to y = 0.
 */
function normalizeGroundOrigin(group) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  box.getCenter(center);

  for (const child of group.children) {
    child.position.x -= center.x;
    child.position.z -= center.z;
    child.position.y -= box.min.y;
  }
  group.updateMatrixWorld(true);
}

function buildServerDataCenter() {
  const group = new THREE.Group();
  group.name = 'ServerDataCenter';

  const frameMat = createMaterial(0x1e293b, { metalness: 0.6, roughness: 0.35 });
  const bodyMat = createMaterial(0x334155, { metalness: 0.5, roughness: 0.4 });
  const bladeMat = createMaterial(0x0f172a, { metalness: 0.4, roughness: 0.5 });
  const accentMat = createMaterial(0x6366f1, {
    metalness: 0.2,
    roughness: 0.25,
    emissive: 0x4f46e5,
    emissiveIntensity: 0.75,
  });
  const ledCyanMat = createMaterial(0x38bdf8, {
    metalness: 0.1,
    roughness: 0.2,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
  });

  // Base plinth and main cabinet
  addBox(group, [1.36, 0.14, 1.36], [0, 0.07, 0], frameMat);
  addBox(group, [1.18, 2.0, 1.12], [0, 1.14, 0], bodyMat);

  // 4 stacked server blades + LED strips
  for (let i = 0; i < 4; i++) {
    const y = 0.48 + i * 0.44;
    addBox(group, [1.04, 0.32, 1.16], [0, y, 0], bladeMat);
    addBox(group, [0.76, 0.05, 0.04], [-0.06, y + 0.06, 0.58], ledCyanMat);
    addBox(group, [0.14, 0.05, 0.04], [0.4, y + 0.06, 0.58], accentMat);
  }

  // Top cooling cap + glowing aggregation beacon
  addBox(group, [1.26, 0.12, 1.2], [0, 2.2, 0], frameMat);
  addCylinder(group, 0.24, 0.3, 0.18, 8, [0, 2.35, 0], accentMat);

  normalizeGroundOrigin(group);
  return group;
}

function buildClientIoT() {
  const group = new THREE.Group();
  group.name = 'ClientIoT';

  const baseMat = createMaterial(0x1e293b, { metalness: 0.5, roughness: 0.4 });
  const shellMat = createMaterial(0xe2e8f0, { metalness: 0.15, roughness: 0.35 });
  const sensorMat = createMaterial(0x0ea5e9, {
    metalness: 0.2,
    roughness: 0.25,
    emissive: 0x0284c7,
    emissiveIntensity: 0.7,
  });
  const antennaMat = createMaterial(0x475569, { metalness: 0.65, roughness: 0.3 });

  // Mounting base + rounded gateway body
  addCylinder(group, 0.38, 0.44, 0.12, 12, [0, 0.06, 0], baseMat);
  addBox(group, [0.64, 0.34, 0.52], [0, 0.29, 0], shellMat);

  // Sensor dome & front indicator strip
  addCylinder(group, 0.14, 0.18, 0.1, 12, [0, 0.51, 0.04], sensorMat);
  addBox(group, [0.36, 0.06, 0.04], [0, 0.3, 0.26], sensorMat);

  // Dual RF antennas
  addCylinder(group, 0.022, 0.032, 0.52, 8, [-0.2, 0.7, -0.14], antennaMat);
  addCylinder(group, 0.022, 0.032, 0.42, 8, [0.2, 0.65, -0.14], antennaMat);
  addCylinder(group, 0.04, 0.04, 0.05, 8, [-0.2, 0.98, -0.14], sensorMat);

  normalizeGroundOrigin(group);
  return group;
}

function buildClientMobile() {
  const group = new THREE.Group();
  group.name = 'ClientMobile';

  const dockMat = createMaterial(0x1e293b, { metalness: 0.5, roughness: 0.45 });
  const frameMat = createMaterial(0x475569, { metalness: 0.7, roughness: 0.25 });
  const screenMat = createMaterial(0x0f172a, {
    metalness: 0.1,
    roughness: 0.15,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
  });
  const uiBarMat = createMaterial(0x38bdf8, {
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
  });

  // Charging stand base
  addCylinder(group, 0.32, 0.38, 0.08, 16, [0, 0.04, 0], dockMat);
  addBox(group, [0.18, 0.22, 0.1], [0, 0.16, -0.06], dockMat);

  // Tilted smartphone assembly
  const phone = new THREE.Group();
  phone.position.set(0, 0.54, 0.03);
  phone.rotation.x = -0.22;

  addBox(group, [0.46, 0.88, 0.06], [0, 0, 0], frameMat);
  addBox(group, [0.4, 0.78, 0.02], [0, 0, 0.032], screenMat);
  addBox(group, [0.26, 0.06, 0.015], [0, 0.16, 0.042], uiBarMat);
  addBox(group, [0.2, 0.06, 0.015], [-0.03, 0.04, 0.042], uiBarMat);
  addBox(group, [0.14, 0.16, 0.02], [-0.1, 0.28, -0.035], dockMat);

  group.add(phone);
  normalizeGroundOrigin(group);
  return group;
}

function buildClientEdge() {
  const group = new THREE.Group();
  group.name = 'ClientEdge';

  const chassisMat = createMaterial(0x1e293b, { metalness: 0.55, roughness: 0.4 });
  const finMat = createMaterial(0x64748b, { metalness: 0.75, roughness: 0.3 });
  const ledMat = createMaterial(0x22c55e, {
    emissive: 0x16a34a,
    emissiveIntensity: 0.9,
  });
  const portMat = createMaterial(0xf59e0b, {
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
  });

  // Feet
  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.26, 0.26]) {
      addCylinder(group, 0.06, 0.07, 0.06, 8, [x, 0.03, z], chassisMat);
    }
  }

  // Main industrial box
  addBox(group, [0.86, 0.34, 0.68], [0, 0.23, 0], chassisMat);

  // Top heatsink cooling fins
  for (let i = -3; i <= 3; i++) {
    addBox(group, [0.05, 0.14, 0.58], [i * 0.11, 0.47, 0], finMat);
  }

  // Front LED status & port accents
  addBox(group, [0.28, 0.05, 0.03], [-0.18, 0.25, 0.345], ledMat);
  addBox(group, [0.12, 0.08, 0.03], [0.24, 0.23, 0.345], portMat);

  normalizeGroundOrigin(group);
  return group;
}

function buildClientCar() {
  const group = new THREE.Group();
  group.name = 'ClientCar';

  const bodyMat = createMaterial(0x38bdf8, { metalness: 0.4, roughness: 0.3 });
  const cabinMat = createMaterial(0x0f172a, { metalness: 0.2, roughness: 0.15 });
  const wheelMat = createMaterial(0x1e293b, { metalness: 0.2, roughness: 0.75 });
  const rimMat = createMaterial(0x94a3b8, { metalness: 0.75, roughness: 0.3 });
  const headLightMat = createMaterial(0xfef08a, {
    emissive: 0xfacc15,
    emissiveIntensity: 0.9,
  });
  const tailLightMat = createMaterial(0xf43f5e, {
    emissive: 0xe11d48,
    emissiveIntensity: 0.8,
  });
  const lidarMat = createMaterial(0x6366f1, {
    emissive: 0x4f46e5,
    emissiveIntensity: 0.8,
  });

  // Lower chassis + upper cabin
  addBox(group, [0.68, 0.24, 1.24], [0, 0.24, 0], bodyMat);
  addBox(group, [0.56, 0.22, 0.64], [0, 0.47, -0.04], cabinMat);

  // 4 wheels + hubcaps
  for (const x of [-0.35, 0.35]) {
    for (const z of [-0.38, 0.38]) {
      addCylinder(group, 0.14, 0.14, 0.1, 12, [x, 0.14, z], wheelMat, [0, 0, Math.PI / 2]);
      addCylinder(group, 0.07, 0.07, 0.11, 8, [x, 0.14, z], rimMat, [0, 0, Math.PI / 2]);
    }
  }

  // Headlights, taillights & roof LiDAR puck
  addBox(group, [0.16, 0.06, 0.04], [-0.22, 0.26, 0.62], headLightMat);
  addBox(group, [0.16, 0.06, 0.04], [0.22, 0.26, 0.62], headLightMat);
  addBox(group, [0.16, 0.06, 0.04], [-0.22, 0.26, -0.62], tailLightMat);
  addBox(group, [0.16, 0.06, 0.04], [0.22, 0.26, -0.62], tailLightMat);
  addCylinder(group, 0.09, 0.11, 0.09, 12, [0, 0.62, -0.02], lidarMat);

  normalizeGroundOrigin(group);
  return group;
}

function countTriangles(object) {
  let tris = 0;
  object.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const geom = child.geometry;
      tris += geom.index ? geom.index.count / 3 : geom.attributes.position.count / 3;
    }
  });
  return Math.round(tris);
}

async function exportAndVerify(filename, buildFn) {
  const exporter = new GLTFExporter();
  const loader = new GLTFLoader();
  const scene = buildFn();

  const glbBuffer = await exporter.parseAsync(scene, { binary: true });
  const outPath = path.join(OUTPUT_DIR, filename);
  await writeFile(outPath, Buffer.from(glbBuffer));

  // Round-trip verify with GLTFLoader
  const parsed = await new Promise((resolve, reject) => {
    loader.parse(glbBuffer, '', resolve, reject);
  });

  const box = new THREE.Box3().setFromObject(parsed.scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const tris = countTriangles(parsed.scene);

  console.log(
    `${filename}: ${glbBuffer.byteLength} bytes | ${tris} tris | size=[${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}] | minY=${box.min.y.toFixed(3)}`,
  );
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const models = [
    ['server-datacenter.glb', buildServerDataCenter],
    ['client-iot.glb', buildClientIoT],
    ['client-mobile.glb', buildClientMobile],
    ['client-edge.glb', buildClientEdge],
    ['client-car.glb', buildClientCar],
  ];

  for (const [filename, builder] of models) {
    await exportAndVerify(filename, builder);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
