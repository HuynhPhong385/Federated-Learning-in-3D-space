import { Environment, Grid, OrbitControls, useGLTF } from '@react-three/drei';
import type { ClientNodeData } from '../../types/node';
import { ServerNode } from './ServerNode';
import { ClientNode } from './ClientNode';
import {
  CLIENT_MODEL_PATHS,
  SCENE_BG_COLOR,
  SERVER_MODEL_PATH,
} from './sceneConstants';

//useGLTF.preload(SERVER_MODEL_PATH);
//Object.values(CLIENT_MODEL_PATHS).forEach((path) => useGLTF.preload(path));

const SHOWCASE_CLIENTS: ClientNodeData[] = [
  { id: 'c1', label: 'IoT Sensor', deviceType: 'iot', status: 'online', position: [5, 0, 0] },
  { id: 'c2', label: 'Mobile Phone', deviceType: 'mobile', status: 'training', position: [0, 0, 5] },
  { id: 'c3', label: 'Edge Box', deviceType: 'edge', status: 'uploading', position: [-5, 0, 0] },
  { id: 'c4', label: 'Auto Car', deviceType: 'car', status: 'offline', position: [0, 0, -5] },
];

export function SceneContent() {
  return (
    <>
      <color attach="background" args={[SCENE_BG_COLOR]} />

      <ambientLight intensity={0.6} />
      <directionalLight
        position={[10, 15, 10]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <Environment preset="city" />

      <Grid
        args={[30, 30]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={40}
        infiniteGrid
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.05}
        minDistance={4}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2 - 0.05}
      />

      <ServerNode position={[0, 0, 0]} />

      {SHOWCASE_CLIENTS.map((client) => (
        <ClientNode
          key={client.id}
          id={client.id}
          deviceType={client.deviceType}
          status={client.status}
          position={client.position}
        />
      ))}
    </>
  );
}