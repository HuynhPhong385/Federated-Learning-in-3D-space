import * as THREE from 'three';
import type { ClientStatus } from '../../../types/node';

export type TransferDirection = 'download' | 'upload' | 'idle';

export interface DataLinkSpec {
  id: string;
  start: [number, number, number];
  end: [number, number, number];
  status: ClientStatus;
}

export const DIRECTION_COLORS: Record<TransferDirection, string> = {
  download: '#38bdf8',
  upload: '#f59e0b',
  idle: '#64748b',
};

/**
 * Suy ra chiều luồng truyền trọng số từ trạng thái node theo vòng đời FL:
 * - training: nhận global weights từ Server (download)
 * - uploading: gửi local weights về Server (upload)
 */
export function getTransferDirection(status: ClientStatus): TransferDirection {
  if (status === 'training') return 'download';
  if (status === 'uploading') return 'upload';
  return 'idle';
}

/**
 * Tạo đường cong Bezier bậc 2 vồng nhẹ lên trục Y để kết nối Server và Client
 * mà không cắt xuyên qua mặt sàn hoặc các khối thiết bị khác.
 */
export function createLinkCurve(
  start: [number, number, number],
  end: [number, number, number],
  arcHeight = 1.4,
): THREE.QuadraticBezierCurve3 {
  const startVec = new THREE.Vector3(...start);
  const endVec = new THREE.Vector3(...end);
  const midVec = new THREE.Vector3()
    .addVectors(startVec, endVec)
    .multiplyScalar(0.5);
  midVec.y = Math.max(startVec.y, endVec.y) + arcHeight;

  return new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
}
