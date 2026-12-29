import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateMockClients } from '../src/data/mockNodes.ts';
import {
  DEFAULT_MIN_NODE_SPACING,
  DEFAULT_SERVER_CLEARANCE,
  SERVER_NODE_ID,
  applyTopologyLayout,
  computeLayoutQualityMetrics,
  computeTopologyLayout,
} from '../src/layouts/index.ts';
import type { LayoutType } from '../src/types/layout.ts';

const LAYOUT_TYPES: readonly LayoutType[] = ['circular', 'grid3d', 'network'];
const TEST_SCALES = [0, 1, 6, 24, 50, 100, 200] as const;

describe('Automatic 3D Topology Layout Algorithms (GĐ2 - Dev 7)', () => {
  for (const layoutType of LAYOUT_TYPES) {
    describe(`Layout: ${layoutType}`, () => {
      for (const count of TEST_SCALES) {
        it(`bố trí hợp lệ, không chồng lấn và đúng vùng an toàn với ${count} nodes`, () => {
          const clients = generateMockClients(count);
          const result = computeTopologyLayout(clients, layoutType);

          assert.equal(result.layoutType, layoutType);
          assert.equal(Object.keys(result.nodePositions).length, count);

          for (const client of clients) {
            const pos = result.nodePositions[client.id];
            assert.ok(pos, `Thiếu tọa độ cho node ${client.id}`);
            assert.ok(
              pos.every((coord) => Number.isFinite(coord)),
              `Tọa độ không hữu hạn cho node ${client.id}: ${pos.join(',')}`,
            );
            assert.ok(
              pos[1] >= result.serverPosition[1],
              `Node ${client.id} bị chìm dưới mặt sàn: y=${pos[1]}`,
            );
          }

          const metrics = computeLayoutQualityMetrics(
            result,
            DEFAULT_MIN_NODE_SPACING,
          );
          assert.equal(metrics.nodeCount, count);
          assert.equal(
            metrics.overlapCount,
            0,
            `Phát hiện ${metrics.overlapCount} cặp chồng lấn ở ${layoutType} (${count} nodes, minPair=${metrics.minPairDistance})`,
          );

          if (count > 0) {
            assert.ok(
              metrics.minServerDistance >= DEFAULT_SERVER_CLEARANCE * 0.95,
              `Node quá sát Server ở ${layoutType} (${count} nodes): ${metrics.minServerDistance}`,
            );
          }
        });
      }

      it('cho kết quả hoàn toàn deterministic với cùng tập đầu vào', () => {
        const clients = generateMockClients(50);
        const first = computeTopologyLayout(clients, layoutType);
        const second = computeTopologyLayout(clients, layoutType);

        assert.deepEqual(first.nodePositions, second.nodePositions);
        assert.deepEqual(first.links, second.links);
        assert.deepEqual(first.bounds, second.bounds);
      });
    });
  }

  it('Lưới 3D (grid3d) phân bổ ít nhất 2 tầng chiều cao khi có từ 6 node trở lên', () => {
    for (const count of [6, 24, 50, 100]) {
      const clients = generateMockClients(count);
      const result = computeTopologyLayout(clients, 'grid3d');
      const uniqueLayers = new Set(
        Object.values(result.nodePositions).map(([, y]) => y),
      );
      assert.ok(
        uniqueLayers.size >= 2,
        `Kỳ vọng >= 2 tầng cho grid3d (${count} nodes), thực tế ${uniqueLayers.size}`,
      );
    }
  });

  it('Bản đồ mạng (network) tạo cấu trúc phân cấp gồm liên kết server, cluster và peer', () => {
    const clients = generateMockClients(24);
    const result = computeTopologyLayout(clients, 'network');
    const kinds = new Set(result.links.map((link) => link.kind));

    assert.ok(kinds.has('server'), 'Thiếu liên kết Hub -> Server');
    assert.ok(kinds.has('cluster'), 'Thiếu liên kết Member -> Hub');
    assert.ok(kinds.has('peer'), 'Thiếu liên kết Peer trong mạng');
    assert.ok(
      result.links.some((link) => link.from === SERVER_NODE_ID),
      'Phải có ít nhất một Hub nối về Server',
    );
  });

  it('Hiệu năng tính toán nhanh cho 200 nodes (< 200ms)', () => {
    const clients = generateMockClients(200);
    for (const layoutType of LAYOUT_TYPES) {
      const result = computeTopologyLayout(clients, layoutType);
      assert.ok(
        result.computeTimeMs < 200,
        `${layoutType} (200 nodes) tính quá chậm: ${result.computeTimeMs.toFixed(2)}ms`,
      );
    }
  });

  it('applyTopologyLayout cập nhật position mà không làm mất metadata node', () => {
    const clients = generateMockClients(12);
    const { clients: positioned, layout } = applyTopologyLayout(
      clients,
      'circular',
    );

    assert.equal(positioned.length, clients.length);
    for (let i = 0; i < clients.length; i += 1) {
      assert.equal(positioned[i].id, clients[i].id);
      assert.equal(positioned[i].deviceType, clients[i].deviceType);
      assert.deepEqual(
        positioned[i].position,
        layout.nodePositions[clients[i].id],
      );
    }
  });
});
