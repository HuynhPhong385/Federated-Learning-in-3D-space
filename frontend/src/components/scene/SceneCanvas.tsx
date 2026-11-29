import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { SceneContent } from './SceneContent'

/**
 * Khung chứa Canvas 3D tự co giãn theo kích thước phần tử cha (Responsive Canvas).
 * R3F sử dụng ResizeObserver trên thẻ div bọc ngoài để tự cập nhật aspect ratio.
 */
export function SceneCanvas() {
  return (
    <div className="scene-container">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [7, 6, 9], fov: 45, near: 0.1, far: 150 }}
      >
        <color attach="background" args={['#0b1020']} />
        <SceneContent />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.05}
          target={[0, 0.5, 0]}
          minDistance={3}
          maxDistance={25}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
    </div>
  )
}
