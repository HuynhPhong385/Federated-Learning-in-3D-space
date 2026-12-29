## Mục tiêu (GĐ 2 - Dev 7)
Xây dựng bộ thuật toán bố trí Node tự động trong không gian 3D (**Automatic Layout Algorithms**) hỗ trợ 3 kiểu Topology, tương thích trực tiếp với Scene 3D & hệ thống VFX (Bezier Tube + Particle Trail) của nhóm và sẵn sàng mở rộng cho 50–200+ node.

## Nội dung đã hoàn thành
1. **Thuật toán bố trí 3D thuần dữ liệu (`frontend/src/layouts/`):**
   - **Vòng tròn đồng tâm (`circularLayout.ts`):** Tự tính sức chứa theo chu vi và khoảng cách tối thiểu, tự mở rộng nhiều vòng đồng tâm so le góc khi số node lớn (24–200+ node).
   - **Lưới 3D phân tầng (`grid3dLayout.ts`):** Bố trí ma trận 3 chiều đối xứng `(X, Y, Z)` trên mặt sàn (`y >= 0`), tự loại vùng chiếm chỗ hình trụ quanh Data Center Server ở tâm.
   - **Bản đồ mạng phân cụm (`networkMapLayout.ts`):** Gom cụm theo loại thiết bị/độ trễ, chọn Hub/Gateway cho từng cụm, tối ưu vị trí 3D bằng Force-Directed Relaxation (deterministic theo seed) kèm tách va chạm, sinh liên kết phân cấp `server`, `cluster` và `peer`.
   - **Đo chất lượng hình học (`layoutUtils.ts`, `index.ts`):** Hàm `computeTopologyLayout`, `applyTopologyLayout` và `computeLayoutQualityMetrics` (tính khoảng cách min, bán kính bao, số cặp chồng lấn).

2. **Tích hợp Scene 3D & VFX (`frontend/src/`):**
   - Giữ nguyên 100% VFX `BezierTubeLayer`, `ParticleTrailSystem`, `ServerNode` pulse ring và thanh điều khiển VFX hiện có.
   - Chuyển đổi mượt vị trí node (`THREE.MathUtils.damp`) khi đổi layout (`ClientNode.tsx`), tự động co giãn mặt sàn/lưới/shadow và tự căn góc nhìn camera (`SceneContent.tsx`, `SceneCanvas.tsx`).
   - Thêm bảng điều khiển **Topology Layout (GĐ2)** cho phép chuyển đổi 3 thuật toán, kiểm thử các mốc **6 / 24 / 50 / 100 Clients** và xem thông số trực tiếp (`App.tsx`, `mockNodes.ts`).

3. **Kiểm chứng (`frontend/tests/layouts.test.ts`):**
   - `npm run test:layouts`: **28/28 tests pass** — xác nhận **0 chồng lấn**, đúng vùng an toàn Server và deterministic ở các mốc `0, 1, 6, 24, 50, 100, 200` nodes (200 nodes tính < 30ms).
   - `npm run lint` (`oxlint`): **0 warnings, 0 errors**.
   - `npm run build` (`tsc -b && vite build`): **Build thành công**.

## Cách chạy kiểm tra
```bash
cd frontend
npm ci
npm run test:layouts
npm run dev
```

## Pull Request / Branch
- Branch: `feat/gd2-automatic-layout-algorithms`
- PR Link: <dán link PR GitHub của bạn vào đây>
