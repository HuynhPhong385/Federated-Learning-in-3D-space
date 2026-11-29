import { SERVER_COLOR } from './sceneConstants'

export interface ServerNodeProps {
  position?: [number, number, number]
}

/**
 * Khối 3D đại diện cho Máy chủ trung tâm (FL Aggregation Server).
 * Kết hợp phần đế trụ và lõi tinh thể để dễ phân biệt với các Client node.
 */
export function ServerNode({ position = [0, 0, 0] }: ServerNodeProps) {
  return (
    <group position={position}>
      {/* Đế máy chủ */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.9, 1.1, 0.4, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Thân trụ trung tâm */}
      <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.9, 1.0]} />
        <meshStandardMaterial
          color={SERVER_COLOR}
          emissive="#4338ca"
          emissiveIntensity={0.4}
          metalness={0.3}
          roughness={0.3}
        />
      </mesh>

      {/* Lõi tín hiệu phía trên */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <octahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial
          color="#a5b4fc"
          emissive="#818cf8"
          emissiveIntensity={0.8}
        />
      </mesh>
    </group>
  )
}
