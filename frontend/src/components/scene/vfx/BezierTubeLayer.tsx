import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STATUS_COLORS } from '../sceneConstants';
import {
  createLinkCurve,
  DIRECTION_COLORS,
  getTransferDirection,
  type DataLinkSpec,
} from './curveUtils';

interface BezierTubeLayerProps {
  links: DataLinkSpec[];
}

interface TubeBucket {
  core: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
}

const TUBE_SEGMENTS = 24;
const TUBE_RADIAL_SEGMENTS = 6;

function paintVertexColor(geometry: THREE.BufferGeometry, color: THREE.Color) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const offset = i * 3;
    colors[offset] = color.r;
    colors[offset + 1] = color.g;
    colors[offset + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function mergeColoredTubes(
  items: { curve: THREE.QuadraticBezierCurve3; colorHex: string }[],
  radius: number,
): THREE.BufferGeometry | null {
  if (items.length === 0) return null;

  const tempColor = new THREE.Color();
  const pieces = items.map(({ curve, colorHex }) => {
    const tube = new THREE.TubeGeometry(
      curve,
      TUBE_SEGMENTS,
      radius,
      TUBE_RADIAL_SEGMENTS,
      false,
    );
    tempColor.set(colorHex);
    paintVertexColor(tube, tempColor);
    return tube;
  });

  const merged = mergeGeometries(pieces, false);
  for (const piece of pieces) {
    piece.dispose();
  }
  return merged;
}

function disposeBucket(bucket: TubeBucket) {
  bucket.core?.dispose();
  bucket.glow?.dispose();
}

/**
 * Gộp toàn bộ đường nối cong Bezier + lớp Tube Glow thành tối đa 5 Draw Call
 * (active core/glow, idle core/glow, inactive core) để giữ FPS > 60 khi lên 100+ node.
 */
export function BezierTubeLayer({ links }: BezierTubeLayerProps) {
  const buckets = useMemo(() => {
    const activeItems: { curve: THREE.QuadraticBezierCurve3; colorHex: string }[] = [];
    const idleItems: { curve: THREE.QuadraticBezierCurve3; colorHex: string }[] = [];
    const inactiveItems: { curve: THREE.QuadraticBezierCurve3; colorHex: string }[] = [];

    for (const link of links) {
      const curve = createLinkCurve(link.start, link.end);
      const direction = getTransferDirection(link.status);

      if (direction !== 'idle') {
        activeItems.push({ curve, colorHex: DIRECTION_COLORS[direction] });
      } else if (link.status === 'offline' || link.status === 'failed') {
        inactiveItems.push({ curve, colorHex: STATUS_COLORS[link.status] });
      } else {
        idleItems.push({ curve, colorHex: STATUS_COLORS[link.status] });
      }
    }

    const active: TubeBucket = {
      core: mergeColoredTubes(activeItems, 0.022),
      glow: mergeColoredTubes(activeItems, 0.065),
    };
    const idle: TubeBucket = {
      core: mergeColoredTubes(idleItems, 0.015),
      glow: mergeColoredTubes(idleItems, 0.038),
    };
    const inactive: TubeBucket = {
      core: mergeColoredTubes(inactiveItems, 0.012),
      glow: null,
    };

    return { active, idle, inactive };
  }, [links]);

  useEffect(() => {
    return () => {
      disposeBucket(buckets.active);
      disposeBucket(buckets.idle);
      disposeBucket(buckets.inactive);
    };
  }, [buckets]);

  return (
    <group name="bezier-tube-layer">
      {buckets.active.core && (
        <mesh geometry={buckets.active.core}>
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.9}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      {buckets.active.glow && (
        <mesh geometry={buckets.active.glow}>
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {buckets.idle.core && (
        <mesh geometry={buckets.idle.core}>
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.45}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      {buckets.idle.glow && (
        <mesh geometry={buckets.idle.glow}>
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.1}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {buckets.inactive.core && (
        <mesh geometry={buckets.inactive.core}>
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.16}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
