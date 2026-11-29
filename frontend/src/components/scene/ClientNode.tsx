import { STATUS_COLORS, type ClientStatus } from './sceneConstants'

export interface ClientNodeProps {
  id: string
  position: [number, number, number]
  status?: ClientStatus
}

/**
 * Khối 3D đại diện cho một thiết bị Client (Edge/IoT) trong mạng FL.
 * Màu sắc thay đổi theo trạng thái hoạt động truyền qua props.
 */
export function ClientNode({
  id,
  position,
  status = 'online',
}: ClientNodeProps) {
  const color = STATUS_COLORS[status]

  return (
    <group name={id} position={position}>
      {/* Đế thiết bị */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.55, 0.24, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Khối hiển thị trạng thái node */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={status === 'offline' ? 0.05 : 0.35}
          roughness={0.35}
        />
      </mesh>
    </group>
  )
}
