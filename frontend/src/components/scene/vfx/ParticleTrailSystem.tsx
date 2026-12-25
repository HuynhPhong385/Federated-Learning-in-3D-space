import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createLinkCurve,
  DIRECTION_COLORS,
  getTransferDirection,
  type DataLinkSpec,
  type TransferDirection,
} from './curveUtils';

interface ParticleTrailSystemProps {
  links: DataLinkSpec[];
  isPlaying?: boolean;
  speed?: number;
}

interface ActiveTrack {
  curve: THREE.QuadraticBezierCurve3;
  direction: Exclude<TransferDirection, 'idle'>;
  color: THREE.Color;
  phaseOffset: number;
}

const PARTICLES_PER_TRAIL = 5;
const TRAIL_SPACING = 0.032;
const BASE_FLOW_SPEED = 0.42;

/**
 * Hệ thống hạt truyền trọng số (Particle Trail) sử dụng duy nhất 1 InstancedMesh
 * để tối ưu số lượng Draw Call khi mở rộng lên nhiều node.
 */
export function ParticleTrailSystem({
  links,
  isPlaying = true,
  speed = 1,
}: ParticleTrailSystemProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const progressRef = useRef(0);

  // Tái sử dụng đối tượng tạm ngoài useFrame để tránh cấp phát bộ nhớ mỗi khung hình
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pointVec = useMemo(() => new THREE.Vector3(), []);

  const activeTracks = useMemo<ActiveTrack[]>(() => {
    const tracks: ActiveTrack[] = [];
    links.forEach((link, index) => {
      const direction = getTransferDirection(link.status);
      if (direction === 'idle') return;

      tracks.push({
        curve: createLinkCurve(link.start, link.end),
        direction,
        color: new THREE.Color(DIRECTION_COLORS[direction]),
        phaseOffset: (index * 0.27) % 1,
      });
    });
    return tracks;
  }, [links]);

  const totalInstances = activeTracks.length * PARTICLES_PER_TRAIL;

  // Cập nhật màu sắc instance khi danh sách đường truyền thay đổi
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || totalInstances === 0) return;

    let instanceIdx = 0;
    for (const track of activeTracks) {
      for (let p = 0; p < PARTICLES_PER_TRAIL; p++) {
        mesh.setColorAt(instanceIdx, track.color);
        instanceIdx++;
      }
    }

    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [activeTracks, totalInstances]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh || totalInstances === 0) return;

    if (isPlaying) {
      // Giới hạn delta tối đa 0.05s để tránh hạt nhảy cóc khi vừa chuyển tab trình duyệt
      const clampedDelta = Math.min(delta, 0.05);
      progressRef.current =
        (progressRef.current + clampedDelta * BASE_FLOW_SPEED * speed) % 1;
    }

    let instanceIdx = 0;
    for (const track of activeTracks) {
      const headProgress = (progressRef.current + track.phaseOffset) % 1;

      for (let p = 0; p < PARTICLES_PER_TRAIL; p++) {
        // Các hạt đuôi bám ngay phía sau hạt đầu dọc theo đường cong
        const linearT = (headProgress - p * TRAIL_SPACING + 1) % 1;
        const curveT = track.direction === 'download' ? linearT : 1 - linearT;

        track.curve.getPointAt(curveT, pointVec);

        // Hạt đầu to và sáng nhất, nhỏ dần về cuối đuôi; mờ nhẹ ở hai đầu mút
        const tailFactor = 1 - p / PARTICLES_PER_TRAIL;
        const edgeFade = Math.sin(linearT * Math.PI);
        const scale = (0.35 + 0.65 * tailFactor) * (0.4 + 0.6 * edgeFade);

        dummy.position.copy(pointVec);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();

        mesh.setMatrixAt(instanceIdx, dummy.matrix);
        instanceIdx++;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  if (totalInstances === 0) {
    return null;
  }

  return (
    <instancedMesh
      key={totalInstances}
      ref={meshRef}
      args={[undefined, undefined, totalInstances]}
      frustumCulled={false}
    >
      <sphereGeometry args={[0.08, 10, 10]} />
      <meshBasicMaterial
        transparent
        opacity={0.95}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
