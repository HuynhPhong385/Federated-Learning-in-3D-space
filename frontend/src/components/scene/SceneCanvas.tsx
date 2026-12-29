import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { ComponentRef, RefObject } from 'react';
import type { LayoutBounds, LayoutResult, LayoutType } from '../../types/layout';
import type { ClientNodeData, Vec3 } from '../../types/node';
import { SCENE_BG_COLOR } from './sceneConstants';
import { SceneContent, type VfxDemoMode } from './SceneContent';

export interface SceneCanvasProps {
  clients?: readonly ClientNodeData[];
  layout?: LayoutResult;
  layoutType?: LayoutType;
  serverPosition?: Vec3;
  demoMode?: VfxDemoMode;
  isPlaying?: boolean;
  speed?: number;
  cameraFitKey?: number;
}

interface CameraAutoFitProps {
  bounds?: LayoutBounds;
  cameraFitKey: number;
  controlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>;
}

/**
 * Tự động căn góc nhìn camera bao quát toàn bộ topology
 * khi người dùng đổi số lượng node hoặc nhấn nút "Căn camera".
 */
function CameraAutoFit({
  bounds,
  cameraFitKey,
  controlsRef,
}: CameraAutoFitProps) {
  const { camera } = useThree();

  useEffect(() => {
    if (!bounds) return;

    const span = Math.max(6, bounds.maxDistance);
    const heightCenter = Math.max(0.8, bounds.height * 0.42);
    const distance = Math.max(12, span * 1.85 + 3.5);

    camera.position.set(
      distance * 0.68,
      Math.max(6.5, distance * 0.56 + bounds.height * 0.35),
      distance * 0.82,
    );
    camera.lookAt(0, heightCenter, 0);

    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(0, heightCenter, 0);
      controls.update();
    }
  }, [camera, cameraFitKey, controlsRef, bounds]);

  return null;
}

/**
 * Khung chứa Canvas 3D tự co giãn theo kích thước phần tử cha (Responsive Canvas).
 * Cấu hình Camera, đổ bóng, tỷ lệ DPI và OrbitControls duy nhất của Scene.
 */
export function SceneCanvas({
  clients,
  layout,
  layoutType = 'circular',
  serverPosition,
  demoMode = 'mixed',
  isPlaying = true,
  speed = 1,
  cameraFitKey = 0,
}: SceneCanvasProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const maxDistance = Math.max(
    40,
    Math.ceil((layout?.bounds.maxDistance ?? 8) * 3.8 + 16),
  );

  return (
    <div className="scene-container">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [8, 6.5, 10], fov: 45, near: 0.1, far: 300 }}
      >
        <color attach="background" args={[SCENE_BG_COLOR]} />
        <SceneContent
          clients={clients}
          layout={layout}
          layoutType={layoutType}
          serverPosition={serverPosition}
          demoMode={demoMode}
          isPlaying={isPlaying}
          speed={speed}
        />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.05}
          target={[0, 0.8, 0]}
          minDistance={4}
          maxDistance={maxDistance}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
        <CameraAutoFit
          bounds={layout?.bounds}
          cameraFitKey={cameraFitKey}
          controlsRef={controlsRef}
        />
      </Canvas>
    </div>
  );
}
