import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import type { ClientNodeData } from '../../types/node';
import { SCENE_BG_COLOR } from './sceneConstants';
import { SceneContent, type VfxDemoMode } from './SceneContent';

export interface SceneCanvasProps {
  clients?: ClientNodeData[];
  serverPosition?: [number, number, number];
  demoMode?: VfxDemoMode;
  isPlaying?: boolean;
  speed?: number;
}

/**
 * Khung chứa Canvas 3D tự co giãn theo kích thước phần tử cha (Responsive Canvas).
 * Cấu hình Camera, đổ bóng, tỷ lệ DPI và OrbitControls duy nhất của Scene.
 */
export function SceneCanvas({
  clients,
  serverPosition,
  demoMode = 'mixed',
  isPlaying = true,
  speed = 1,
}: SceneCanvasProps) {
  return (
    <div className="scene-container">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [8, 6.5, 10], fov: 45, near: 0.1, far: 150 }}
      >
        <color attach="background" args={[SCENE_BG_COLOR]} />
        <SceneContent
          clients={clients}
          serverPosition={serverPosition}
          demoMode={demoMode}
          isPlaying={isPlaying}
          speed={speed}
        />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.05}
          target={[0, 0.8, 0]}
          minDistance={4}
          maxDistance={35}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
    </div>
  );
}
