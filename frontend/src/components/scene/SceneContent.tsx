import { Line } from '@react-three/drei'
import { ClientNode } from './ClientNode'
import { type ClientStatus } from './sceneConstants'
import { ServerNode } from './ServerNode'

interface SampleClient {
  id: string
  position: [number, number, number]
  status: ClientStatus
}

const SERVER_POSITION: [number, number, number] = [0, 0, 0]
const SERVER_LINK_ANCHOR: [number, number, number] = [0, 0.85, 0]

const SAMPLE_STATUSES: ClientStatus[] = [
  'training',
  'uploading',
  'online',
  'training',
  'online',
  'offline',
]

const CLIENT_RADIUS = 4.5

const SAMPLE_CLIENTS: SampleClient[] = SAMPLE_STATUSES.map((status, index) => {
  const angle = (index / SAMPLE_STATUSES.length) * Math.PI * 2
  const x = Number((Math.cos(angle) * CLIENT_RADIUS).toFixed(2))
  const z = Number((Math.sin(angle) * CLIENT_RADIUS).toFixed(2))

  return {
    id: `client-${index + 1}`,
    position: [x, 0, z],
    status,
  }
})

/**
 * Chứa toàn bộ đối tượng 3D của mạng Federated Learning mẫu:
 * 1 Server ở tâm, 6 Client xếp vòng tròn và các đường kết nối tĩnh.
 */
export function SceneContent() {
  return (
    <>
      {/* Ánh sáng môi trường + ánh sáng vòm giúp khối 3D có chiều sâu */}
      <ambientLight intensity={0.4} />
      <hemisphereLight args={['#cbd5e1', '#0f172a', 0.45]} />

      {/* Nguồn sáng chính tạo bóng đổ */}
      <directionalLight
        position={[8, 12, 6]}
        intensity={1.3}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={35}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      {/* Ánh sáng điểm dịu tỏa ra quanh Server trung tâm */}
      <pointLight
        position={[0, 2.5, 0]}
        intensity={1.2}
        distance={10}
        color="#818cf8"
      />

      {/* Mặt sàn nhận bóng đổ và lưới tọa độ */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} metalness={0.1} />
      </mesh>
      <gridHelper args={[16, 16, '#334155', '#1e293b']} position={[0, 0.001, 0]} />

      <ServerNode position={SERVER_POSITION} />

      {SAMPLE_CLIENTS.map((client) => {
        const clientLinkAnchor: [number, number, number] = [
          client.position[0],
          0.55,
          client.position[2],
        ]

        return (
          <group key={client.id}>
            <ClientNode
              id={client.id}
              position={client.position}
              status={client.status}
            />
            <Line
              points={[SERVER_LINK_ANCHOR, clientLinkAnchor]}
              color={client.status === 'offline' ? '#475569' : '#38bdf8'}
              lineWidth={1.5}
              transparent
              opacity={client.status === 'offline' ? 0.25 : 0.6}
            />
          </group>
        )
      })}
    </>
  )
}
