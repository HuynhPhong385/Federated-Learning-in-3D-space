import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type RefObject,
  type WheelEvent,
} from 'react';
import type {
  AggregationAlgorithm,
  BuilderDeviceType,
  BuilderLink,
  BuilderNode,
  DataDistributionType,
} from '../../types/simulation.types';
import './TopologyBuilder.css';

interface TopologyBuilderProps {
  isPaletteOpen: boolean;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  onResetView: () => void;
  onApplyToSimulation: (
    nodes: BuilderNode[],
    links: BuilderLink[],
    algorithm: AggregationAlgorithm,
  ) => void;
}

type BuilderToolMode = 'select' | 'connect' | 'delete';

interface DeviceCatalogItem {
  type: BuilderDeviceType;
  title: string;
  subtitle: string;
  roleTag: string;
  topColor: string;
  sideStart: string;
  sideEnd: string;
  rimColor: string;
  lineColor: string;
  defaultLatency: number;
  defaultSamples: number;
  defaultGflops: number;
  defaultDistribution: DataDistributionType;
}

const DEVICE_CATALOG: DeviceCatalogItem[] = [
  {
    type: 'server',
    title: 'Global Server',
    subtitle: 'Máy chủ tổng hợp trọng số',
    roleTag: 'Server Hub',
    topColor: '#8B5CF6',
    sideStart: '#6366F1',
    sideEnd: '#312E81',
    rimColor: '#8B5CF6',
    lineColor: '#A78BFA',
    defaultLatency: 3,
    defaultSamples: 0,
    defaultGflops: 420,
    defaultDistribution: 'IID',
  },
  {
    type: 'iot',
    title: 'IoT Device',
    subtitle: 'Cảm biến biên • Tài nguyên thấp',
    roleTag: 'IoT Edge',
    topColor: '#FBBF24',
    sideStart: '#D97706',
    sideEnd: '#4A2C0A',
    rimColor: '#F59E0B',
    lineColor: '#EAB308',
    defaultLatency: 48,
    defaultSamples: 14000,
    defaultGflops: 18,
    defaultDistribution: 'Non-IID (α=0.3)',
  },
  {
    type: 'mobile',
    title: 'Mobile Client',
    subtitle: 'Thiết bị di động • Mạng 4G/5G',
    roleTag: 'Mobile Node',
    topColor: '#2DD4BF',
    sideStart: '#0D9488',
    sideEnd: '#0A3E3A',
    rimColor: '#14B8A6',
    lineColor: '#10B981',
    defaultLatency: 26,
    defaultSamples: 22000,
    defaultGflops: 64,
    defaultDistribution: 'IID',
  },
  {
    type: 'edge',
    title: 'Edge Workstation',
    subtitle: 'Trạm GPU biên • Tốc độ cao',
    roleTag: 'Edge GPU',
    topColor: '#38BDF8',
    sideStart: '#0284C7',
    sideEnd: '#0F3B66',
    rimColor: '#0EA5E9',
    lineColor: '#22D3EE',
    defaultLatency: 12,
    defaultSamples: 35000,
    defaultGflops: 210,
    defaultDistribution: 'IID',
  },
  {
    type: 'non-iid',
    title: 'Non-IID / Skew Node',
    subtitle: 'Dữ liệu lệch • Kiểm thử nhiễu',
    roleTag: 'Skew Client',
    topColor: '#FB7185',
    sideStart: '#E11D48',
    sideEnd: '#4C1124',
    rimColor: '#F43F5E',
    lineColor: '#FB7185',
    defaultLatency: 34,
    defaultSamples: 18500,
    defaultGflops: 52,
    defaultDistribution: 'Non-IID (α=0.1)',
  },
];

const DEVICE_MAP: Record<BuilderDeviceType, DeviceCatalogItem> = DEVICE_CATALOG.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<BuilderDeviceType, DeviceCatalogItem>,
);

const INITIAL_BUILDER_NODES: BuilderNode[] = [
  {
    id: 'node-server-1',
    label: 'GLOBAL_SERVER',
    deviceType: 'server',
    status: 'online',
    ipAddress: '192.168.1.1',
    gridX: 0,
    gridY: 0,
    latencyMs: 2.5,
    samplesCount: 0,
    computeCapGflops: 420,
    dataDistribution: 'IID',
    dropoutRate: 0,
  },
  {
    id: 'node-1',
    label: 'CLIENT_1',
    deviceType: 'edge',
    status: 'online',
    ipAddress: '192.168.1.11',
    gridX: -3,
    gridY: 0,
    latencyMs: 14,
    samplesCount: 28000,
    computeCapGflops: 210,
    dataDistribution: 'IID',
    dropoutRate: 2,
  },
  {
    id: 'node-2',
    label: 'CLIENT_2',
    deviceType: 'mobile',
    status: 'online',
    ipAddress: '192.168.1.12',
    gridX: 0,
    gridY: -3,
    latencyMs: 22,
    samplesCount: 24000,
    computeCapGflops: 64,
    dataDistribution: 'IID',
    dropoutRate: 5,
  },
  {
    id: 'node-3',
    label: 'CLIENT_3',
    deviceType: 'mobile',
    status: 'online',
    ipAddress: '192.168.1.13',
    gridX: 3,
    gridY: -3,
    latencyMs: 25,
    samplesCount: 21500,
    computeCapGflops: 64,
    dataDistribution: 'IID',
    dropoutRate: 4,
  },
  {
    id: 'node-4',
    label: 'CLIENT_4',
    deviceType: 'edge',
    status: 'online',
    ipAddress: '192.168.1.14',
    gridX: 3,
    gridY: 0,
    latencyMs: 15,
    samplesCount: 31000,
    computeCapGflops: 210,
    dataDistribution: 'IID',
    dropoutRate: 1,
  },
  {
    id: 'node-5',
    label: 'CLIENT_5',
    deviceType: 'iot',
    status: 'online',
    ipAddress: '192.168.1.15',
    gridX: 3,
    gridY: 3,
    latencyMs: 52,
    samplesCount: 14200,
    computeCapGflops: 18,
    dataDistribution: 'Non-IID (α=0.3)',
    dropoutRate: 12,
  },
  {
    id: 'node-6',
    label: 'CLIENT_6',
    deviceType: 'non-iid',
    status: 'online',
    ipAddress: '192.168.1.16',
    gridX: 0,
    gridY: 3,
    latencyMs: 31,
    samplesCount: 19000,
    computeCapGflops: 52,
    dataDistribution: 'Non-IID (α=0.1)',
    dropoutRate: 8,
  },
  {
    id: 'node-7',
    label: 'CLIENT_7',
    deviceType: 'non-iid',
    status: 'online',
    ipAddress: '192.168.1.17',
    gridX: -3,
    gridY: 3,
    latencyMs: 36,
    samplesCount: 17500,
    computeCapGflops: 52,
    dataDistribution: 'Non-IID (α=0.1)',
    dropoutRate: 9,
  },
  {
    id: 'node-8',
    label: 'CLIENT_8',
    deviceType: 'iot',
    status: 'online',
    ipAddress: '192.168.1.18',
    gridX: -3,
    gridY: -3,
    latencyMs: 49,
    samplesCount: 15000,
    computeCapGflops: 18,
    dataDistribution: 'Non-IID (α=0.3)',
    dropoutRate: 11,
  },
];

const INITIAL_BUILDER_LINKS: BuilderLink[] = INITIAL_BUILDER_NODES.filter(
  (n) => n.deviceType !== 'server',
).map((n) => ({
  id: `link-${n.id}`,
  sourceId: n.id,
  targetId: 'node-server-1',
  bandwidthMbps: n.deviceType === 'edge' ? 500 : n.deviceType === 'mobile' ? 120 : 40,
  latencyMs: n.latencyMs,
  packetLossPct: n.deviceType === 'iot' ? 1.8 : 0.3,
}));

const BASE_W = 1200;
const BASE_H = 680;
const CENTER_X = 600;
const CENTER_Y = 340;
const ISO_X = 72;
const ISO_Y = 41;

let nodeIdCounter = 1;
let linkIdCounter = 1;

function createNodeId(): string {
  const id = `node-${Date.now()}-${nodeIdCounter}`;
  nodeIdCounter += 1;
  return id;
}

function createLinkId(sourceId: string, targetId: string): string {
  const id = `link-${sourceId}-${targetId}-${Date.now()}-${linkIdCounter}`;
  linkIdCounter += 1;
  return id;
}

function toIso(gx: number, gy: number) {
  return {
    x: CENTER_X + (gx - gy) * ISO_X,
    y: CENTER_Y + (gx + gy) * ISO_Y,
  };
}

function rawFromIso(svgX: number, svgY: number) {
  const dx = (svgX - CENTER_X) / ISO_X;
  const dy = (svgY - CENTER_Y) / ISO_Y;
  return {
    gx: (dx + dy) / 2,
    gy: (dy - dx) / 2,
  };
}

function fromIso(svgX: number, svgY: number) {
  const raw = rawFromIso(svgX, svgY);
  return {
    gx: Math.round(raw.gx),
    gy: Math.round(raw.gy),
  };
}

function buildDiamondPoints(gx: number, gy: number, halfSpan: number): string {
  const top = toIso(gx - halfSpan, gy - halfSpan);
  const right = toIso(gx + halfSpan, gy - halfSpan);
  const bottom = toIso(gx + halfSpan, gy + halfSpan);
  const left = toIso(gx - halfSpan, gy + halfSpan);
  return `${top.x},${top.y} ${right.x},${right.y} ${bottom.x},${bottom.y} ${left.x},${left.y}`;
}

interface UseEdgeAutoPanOptions {
  containerRef: RefObject<HTMLElement | null>;
  isDragging: boolean;
  edgeThreshold?: number;
  maxSpeed?: number;
  onAutoPanFrame: (vx: number, vy: number, clientX: number, clientY: number) => void;
}

/** Tự động trượt khung nhìn 3D khi kéo thiết bị tới gần mép khung hình */
function useEdgeAutoPan({
  containerRef,
  isDragging,
  edgeThreshold = 56,
  maxSpeed = 15,
  onAutoPanFrame,
}: UseEdgeAutoPanOptions) {
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const callbackRef = useRef(onAutoPanFrame);

  useEffect(() => {
    callbackRef.current = onAutoPanFrame;
  }, [onAutoPanFrame]);

  useEffect(() => {
    if (!isDragging) {
      pointerPosRef.current = null;
      return;
    }

    const updatePointer = (e: globalThis.PointerEvent | globalThis.MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('pointermove', updatePointer, { passive: true });
    window.addEventListener('dragover', updatePointer, { passive: true });

    let rafId: number;

    const tick = () => {
      const container = containerRef.current;
      const pointer = pointerPosRef.current;

      if (container && pointer) {
        const rect = container.getBoundingClientRect();
        const distLeft = pointer.x - rect.left;
        const distRight = rect.right - pointer.x;
        const distTop = pointer.y - rect.top;
        const distBottom = rect.bottom - pointer.y;

        let vx = 0;
        let vy = 0;

        if (distLeft < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.18, (edgeThreshold - distLeft) / edgeThreshold));
          vx = -factor * maxSpeed;
        } else if (distRight < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.18, (edgeThreshold - distRight) / edgeThreshold));
          vx = factor * maxSpeed;
        }

        if (distTop < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.18, (edgeThreshold - distTop) / edgeThreshold));
          vy = -factor * maxSpeed;
        } else if (distBottom < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.18, (edgeThreshold - distBottom) / edgeThreshold));
          vy = factor * maxSpeed;
        }

        if (vx !== 0 || vy !== 0) {
          callbackRef.current(vx, vy, pointer.x, pointer.y);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', updatePointer);
      window.removeEventListener('dragover', updatePointer);
    };
  }, [isDragging, containerRef, edgeThreshold, maxSpeed]);
}

export function TopologyBuilder({
  isPaletteOpen,
  zoom,
  onZoomIn,
  onZoomOut,
  pan,
  onPanChange,
  onResetView,
  onApplyToSimulation,
}: TopologyBuilderProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [viewportSize, setViewportSize] = useState({ width: BASE_W, height: BASE_H });
  const [nodes, setNodes] = useState<BuilderNode[]>(INITIAL_BUILDER_NODES);
  const [links, setLinks] = useState<BuilderLink[]>(INITIAL_BUILDER_LINKS);
  const [algorithm, setAlgorithm] = useState<AggregationAlgorithm>('FedAvg');

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('node-server-1');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useState<BuilderToolMode>('select');
  const [pendingSourceId, setPendingSourceId] = useState<string | null>(null);

  const [isDeviceListOpen, setIsDeviceListOpen] = useState(true);
  const [isPanMode, setIsPanMode] = useState(true);
  const [isPanning, setIsPanning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [hoverGridCell, setHoverGridCell] = useState<{ gx: number; gy: number } | null>(null);
  const [draggedDeviceType, setDraggedDeviceType] = useState<BuilderDeviceType | null>(null);

  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const panRef = useRef(pan);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  // Theo dõi kích thước khung nhìn thực tế để tính lưới trải dài vô tận theo tầm nhìn
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Kết thúc kéo thả an toàn ngay cả khi thả chuột ngoài khung nhìn
  useEffect(() => {
    if (!draggingNodeId && !isPanning) return;

    const handleWindowPointerUp = () => {
      setDraggingNodeId(null);
      setHoverGridCell(null);
      setIsPanning(false);
      panOriginRef.current = null;
      lastPointerRef.current = null;
    };

    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => window.removeEventListener('pointerup', handleWindowPointerUp);
  }, [draggingNodeId, isPanning]);

  // Tính phạm vi lưới và tâm camera trong không gian SVG dựa trên pan & zoom hiện tại
  const visibleGridBounds = useMemo(() => {
    const baseScale = Math.min(viewportSize.width / BASE_W, viewportSize.height / BASE_H) || 1;
    const effectiveScale = baseScale * zoom;

    const camSvgX = CENTER_X - pan.x / effectiveScale;
    const camSvgY = CENTER_Y - pan.y / effectiveScale;
    const halfSvgW = viewportSize.width / 2 / effectiveScale;
    const halfSvgH = viewportSize.height / 2 / effectiveScale;

    const corners = [
      rawFromIso(camSvgX - halfSvgW, camSvgY - halfSvgH),
      rawFromIso(camSvgX + halfSvgW, camSvgY - halfSvgH),
      rawFromIso(camSvgX + halfSvgW, camSvgY + halfSvgH),
      rawFromIso(camSvgX - halfSvgW, camSvgY + halfSvgH),
    ];

    const gxVals = corners.map((c) => c.gx);
    const gyVals = corners.map((c) => c.gy);

    const margin = 4;
    const minGx = Math.floor(Math.min(...gxVals)) - margin;
    const maxGx = Math.ceil(Math.max(...gxVals)) + margin;
    const minGy = Math.floor(Math.min(...gyVals)) - margin;
    const maxGy = Math.ceil(Math.max(...gyVals)) + margin;

    const camGrid = fromIso(camSvgX, camSvgY);

    return {
      camSvgX,
      camSvgY,
      halfSvgW,
      halfSvgH,
      camGrid,
      minGx,
      maxGx,
      minGy,
      maxGy,
    };
  }, [viewportSize.width, viewportSize.height, pan.x, pan.y, zoom]);

  const clientToGrid = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { gx: 0, gy: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { gx: 0, gy: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return fromIso(transformed.x, transformed.y);
  };

  const isCellOccupied = (gx: number, gy: number, ignoreNodeId?: string) => {
    return nodes.some((n) => n.id !== ignoreNodeId && n.gridX === gx && n.gridY === gy);
  };

  // Tự động trượt camera khi kéo thiết bị chạm mép khung 3D
  useEdgeAutoPan({
    containerRef: viewportRef,
    isDragging: Boolean(draggingNodeId || draggedDeviceType),
    edgeThreshold: 56,
    maxSpeed: 15,
    onAutoPanFrame: (vx, vy, clientX, clientY) => {
      lastPointerRef.current = { x: clientX, y: clientY };
      const nextPan = {
        x: panRef.current.x - vx,
        y: panRef.current.y - vy,
      };
      panRef.current = nextPan;
      onPanChange(nextPan);
    },
  });

  // Đồng bộ vị trí thiết bị đang kéo ngay khi camera tự động trượt qua khung hình mới
  useEffect(() => {
    if ((!draggingNodeId && !draggedDeviceType) || !lastPointerRef.current) return;

    const { x, y } = lastPointerRef.current;
    const cell = clientToGrid(x, y);
    setHoverGridCell((prev) =>
      prev && prev.gx === cell.gx && prev.gy === cell.gy ? prev : cell,
    );

    if (draggingNodeId) {
      setNodes((prev) => {
        const occupied = prev.some(
          (n) => n.id !== draggingNodeId && n.gridX === cell.gx && n.gridY === cell.gy,
        );
        if (occupied) return prev;
        return prev.map((n) =>
          n.id === draggingNodeId && (n.gridX !== cell.gx || n.gridY !== cell.gy)
            ? { ...n, gridX: cell.gx, gridY: cell.gy }
            : n,
        );
      });
    }
  }, [pan.x, pan.y, draggingNodeId, draggedDeviceType]);

  // Tìm ô trống gần tâm tầm nhìn hiện tại nhất khi bấm thêm nhanh từ danh sách bên trái
  const findNextAvailableGrid = (): { gx: number; gy: number } => {
    const { gx: originX, gy: originY } = visibleGridBounds.camGrid;
    for (let radius = 0; radius <= 40; radius += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        for (let dy = -radius; dy <= radius; dy += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const cx = originX + dx;
          const cy = originY + dy;
          if (!isCellOccupied(cx, cy)) {
            return { gx: cx, gy: cy };
          }
        }
      }
    }
    return { gx: originX + 1, gy: originY + 1 };
  };

  const addNodeToCanvas = (
    deviceType: BuilderDeviceType,
    targetCell?: { gx: number; gy: number },
  ) => {
    const spec = DEVICE_MAP[deviceType];
    const cell =
      targetCell && !isCellOccupied(targetCell.gx, targetCell.gy)
        ? targetCell
        : findNextAvailableGrid();

    const existingServers = nodes.filter((n) => n.deviceType === 'server');
    const existingClients = nodes.filter((n) => n.deviceType !== 'server');
    const nextIndex =
      deviceType === 'server' ? existingServers.length + 1 : existingClients.length + 1;

    const newNodeId = createNodeId();
    const newNode: BuilderNode = {
      id: newNodeId,
      label: deviceType === 'server' ? `SERVER_${nextIndex}` : `CLIENT_${nextIndex}`,
      deviceType,
      status: 'online',
      ipAddress:
        deviceType === 'server'
          ? `192.168.1.${nextIndex}`
          : `192.168.1.${10 + nextIndex}`,
      gridX: cell.gx,
      gridY: cell.gy,
      latencyMs: spec.defaultLatency,
      samplesCount: spec.defaultSamples,
      computeCapGflops: spec.defaultGflops,
      dataDistribution: spec.defaultDistribution,
      dropoutRate: deviceType === 'iot' ? 10 : deviceType === 'mobile' ? 5 : 2,
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newNodeId);
    setSelectedLinkId(null);

    if (deviceType !== 'server' && existingServers.length > 0) {
      const primaryServer = existingServers[0];
      const newLink: BuilderLink = {
        id: `link-${newNodeId}-${primaryServer.id}`,
        sourceId: newNodeId,
        targetId: primaryServer.id,
        bandwidthMbps: deviceType === 'edge' ? 500 : deviceType === 'mobile' ? 120 : 40,
        latencyMs: spec.defaultLatency,
        packetLossPct: deviceType === 'iot' ? 1.5 : 0.2,
      };
      setLinks((prev) => [...prev, newLink]);
    }
  };

  const handleDeleteNode = (nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setLinks((prev) => prev.filter((l) => l.sourceId !== nodeId && l.targetId !== nodeId));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
    if (pendingSourceId === nodeId) {
      setPendingSourceId(null);
    }
  };

  const handleDuplicateNode = (node: BuilderNode) => {
    addNodeToCanvas(node.deviceType);
  };

  const handleDeleteLink = (linkId: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== linkId));
    if (selectedLinkId === linkId) {
      setSelectedLinkId(null);
    }
  };

  const handleNodeClick = (node: BuilderNode) => {
    if (toolMode === 'delete') {
      handleDeleteNode(node.id);
      return;
    }

    if (toolMode === 'connect') {
      if (!pendingSourceId) {
        setPendingSourceId(node.id);
        setSelectedNodeId(node.id);
        setSelectedLinkId(null);
        return;
      }
      if (pendingSourceId === node.id) {
        setPendingSourceId(null);
        return;
      }

      const duplicate = links.some(
        (l) =>
          (l.sourceId === pendingSourceId && l.targetId === node.id) ||
          (l.sourceId === node.id && l.targetId === pendingSourceId),
      );
      if (!duplicate) {
        const newLink: BuilderLink = {
          id: createLinkId(pendingSourceId, node.id),
          sourceId: pendingSourceId,
          targetId: node.id,
          bandwidthMbps: 150,
          latencyMs: Math.round((node.latencyMs + 10) / 2),
          packetLossPct: 0.4,
        };
        setLinks((prev) => [...prev, newLink]);
        setSelectedLinkId(newLink.id);
        setSelectedNodeId(null);
      }
      setPendingSourceId(null);
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedLinkId(null);
  };

  const handleLinkClick = (link: BuilderLink) => {
    if (toolMode === 'delete') {
      handleDeleteLink(link.id);
      return;
    }
    setSelectedLinkId(link.id);
    setSelectedNodeId(null);
  };

  const handleNodePointerDown = (e: PointerEvent<SVGGElement>, nodeId: string) => {
    e.stopPropagation();
    if (toolMode !== 'select') return;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    setDraggingNodeId(nodeId);
    setSelectedNodeId(nodeId);
    setSelectedLinkId(null);
  };

  const handleViewportPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, .tb-iso-node, .tb-iso-link-hit')) return;
    if (!isPanMode && e.button !== 1) return;
    setIsPanning(true);
    panOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleViewportPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingNodeId) {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      const cell = clientToGrid(e.clientX, e.clientY);
      setHoverGridCell(cell);
      if (!isCellOccupied(cell.gx, cell.gy, draggingNodeId)) {
        setNodes((prev) =>
          prev.map((n) => (n.id === draggingNodeId ? { ...n, gridX: cell.gx, gridY: cell.gy } : n)),
        );
      }
      return;
    }

    if (isPanning && panOriginRef.current) {
      const dx = e.clientX - panOriginRef.current.x;
      const dy = e.clientY - panOriginRef.current.y;
      onPanChange({
        x: panOriginRef.current.panX + dx,
        y: panOriginRef.current.panY + dy,
      });
    }
  };

  const handleViewportPointerUp = () => {
    setDraggingNodeId(null);
    setHoverGridCell(null);
    setIsPanning(false);
    panOriginRef.current = null;
    lastPointerRef.current = null;
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) onZoomIn();
    else if (e.deltaY > 0) onZoomOut();
  };

  const handleCanvasDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    const cell = clientToGrid(e.clientX, e.clientY);
    setHoverGridCell(cell);
  };

  const handleCanvasDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rawType = (e.dataTransfer.getData('application/fl-device') ||
      draggedDeviceType) as BuilderDeviceType | '';
    if (rawType && DEVICE_MAP[rawType]) {
      const cell = clientToGrid(e.clientX, e.clientY);
      addNodeToCanvas(rawType, cell);
    }
    setDraggedDeviceType(null);
    setHoverGridCell(null);
    lastPointerRef.current = null;
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && viewportRef.current) {
        await viewportRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const applyPresetTopology = (preset: 'star' | 'iot-stress' | 'clear') => {
    setSelectedLinkId(null);
    setPendingSourceId(null);

    if (preset === 'clear') {
      setNodes([INITIAL_BUILDER_NODES[0]]);
      setLinks([]);
      setSelectedNodeId(INITIAL_BUILDER_NODES[0].id);
      return;
    }

    if (preset === 'star') {
      setNodes(INITIAL_BUILDER_NODES);
      setLinks(INITIAL_BUILDER_LINKS);
      setSelectedNodeId('node-server-1');
      return;
    }

    const stressNodes: BuilderNode[] = [
      INITIAL_BUILDER_NODES[0],
      {
        id: 'node-s1',
        label: 'IOT_SENSOR_1',
        deviceType: 'iot',
        status: 'online',
        ipAddress: '192.168.1.21',
        gridX: -3,
        gridY: -2,
        latencyMs: 58,
        samplesCount: 12000,
        computeCapGflops: 16,
        dataDistribution: 'Non-IID (α=0.1)',
        dropoutRate: 15,
      },
      {
        id: 'node-s2',
        label: 'IOT_SENSOR_2',
        deviceType: 'iot',
        status: 'online',
        ipAddress: '192.168.1.22',
        gridX: 3,
        gridY: -2,
        latencyMs: 62,
        samplesCount: 11500,
        computeCapGflops: 16,
        dataDistribution: 'Non-IID (α=0.1)',
        dropoutRate: 18,
      },
      {
        id: 'node-s3',
        label: 'SKEW_NODE_3',
        deviceType: 'non-iid',
        status: 'online',
        ipAddress: '192.168.1.23',
        gridX: 3,
        gridY: 2,
        latencyMs: 39,
        samplesCount: 24000,
        computeCapGflops: 48,
        dataDistribution: 'Non-IID (α=0.1)',
        dropoutRate: 9,
      },
      {
        id: 'node-s4',
        label: 'EDGE_GPU_4',
        deviceType: 'edge',
        status: 'online',
        ipAddress: '192.168.1.24',
        gridX: -3,
        gridY: 2,
        latencyMs: 11,
        samplesCount: 42000,
        computeCapGflops: 240,
        dataDistribution: 'IID',
        dropoutRate: 1,
      },
    ];
    const stressLinks: BuilderLink[] = stressNodes
      .filter((n) => n.deviceType !== 'server')
      .map((n) => ({
        id: `link-${n.id}`,
        sourceId: n.id,
        targetId: 'node-server-1',
        bandwidthMbps: n.deviceType === 'edge' ? 500 : 32,
        latencyMs: n.latencyMs,
        packetLossPct: n.deviceType === 'iot' ? 2.4 : 0.4,
      }));
    setNodes(stressNodes);
    setLinks(stressLinks);
    setSelectedNodeId('node-s1');
  };

  const updateSelectedNode = (patch: Partial<BuilderNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const updateSelectedLink = (patch: Partial<BuilderLink>) => {
    if (!selectedLinkId) return;
    setLinks((prev) => prev.map((l) => (l.id === selectedLinkId ? { ...l, ...patch } : l)));
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );
  const selectedLink = useMemo(
    () => links.find((l) => l.id === selectedLinkId) ?? null,
    [links, selectedLinkId],
  );

  const topologyStats = useMemo(() => {
    const serverCount = nodes.filter((n) => n.deviceType === 'server').length;
    const clientNodes = nodes.filter((n) => n.deviceType !== 'server');
    const connectedIds = new Set<string>();
    links.forEach((l) => {
      connectedIds.add(l.sourceId);
      connectedIds.add(l.targetId);
    });
    const isolatedClients = clientNodes.filter((c) => !connectedIds.has(c.id));
    const totalSamples = clientNodes.reduce((sum, c) => sum + c.samplesCount, 0);
    const maxLatency =
      clientNodes.length > 0 ? Math.max(...clientNodes.map((c) => c.latencyMs)) : 0;

    return {
      serverCount,
      clientCount: clientNodes.length,
      isolatedCount: isolatedClients.length,
      totalSamples,
      maxLatency,
      isValid: serverCount >= 1 && clientNodes.length >= 1 && isolatedClients.length === 0,
    };
  }, [nodes, links]);

  const gxIndices = useMemo(() => {
    const arr: number[] = [];
    for (let i = visibleGridBounds.minGx; i <= visibleGridBounds.maxGx; i += 1) {
      arr.push(i);
    }
    return arr;
  }, [visibleGridBounds.minGx, visibleGridBounds.maxGx]);

  const gyIndices = useMemo(() => {
    const arr: number[] = [];
    for (let j = visibleGridBounds.minGy; j <= visibleGridBounds.maxGy; j += 1) {
      arr.push(j);
    }
    return arr;
  }, [visibleGridBounds.minGy, visibleGridBounds.maxGy]);

  return (
    <div className="tb-workspace">
      {/* ==================== 1. CỘT TRÁI: THƯ VIỆN THIẾT BỊ ==================== */}
      {isPaletteOpen && (
        <aside className="tb-palette-panel" aria-label="Thư viện thiết bị FL">
          <button
            type="button"
            className="tb-palette-header"
            onClick={() => setIsDeviceListOpen((prev) => !prev)}
          >
            <span>Thiết bị ({DEVICE_CATALOG.length})</span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className={`tb-caret ${isDeviceListOpen ? 'is-expanded' : ''}`}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {isDeviceListOpen && (
            <div className="tb-palette-body">
              <p className="tb-palette-hint">Kéo thả vào lưới 3D hoặc bấm để thêm nhanh</p>

              <div className="tb-device-list">
                {DEVICE_CATALOG.map((item) => (
                  <div
                    key={item.type}
                    className="tb-device-card"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/fl-device', item.type);
                      setDraggedDeviceType(item.type);
                    }}
                    onDragEnd={() => {
                      setDraggedDeviceType(null);
                      setHoverGridCell(null);
                      lastPointerRef.current = null;
                    }}
                    onClick={() => addNodeToCanvas(item.type)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        addNodeToCanvas(item.type);
                      }
                    }}
                  >
                    <svg width="46" height="42" viewBox="0 0 56 50" className="tb-device-iso-icon">
                      <polygon
                        points="28,8 48,19 28,30 8,19"
                        fill="#141B29"
                        stroke={item.rimColor}
                        strokeWidth="1.4"
                      />
                      <ellipse cx="28" cy="21" rx="14" ry="7.5" fill={item.sideEnd} />
                      <path
                        d="M 18 13 L 18 20 A 10 5.5 0 0 0 38 20 L 38 13 Z"
                        fill={item.sideStart}
                      />
                      <ellipse
                        cx="28"
                        cy="13"
                        rx="10"
                        ry="5.5"
                        fill={item.topColor}
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.8"
                      />
                    </svg>

                    <div className="tb-device-meta">
                      <span className="tb-device-title">{item.title}</span>
                      <span className="tb-device-sub">{item.subtitle}</span>
                    </div>

                    <span className="tb-device-add-plus" title="Thêm vào lưới">
                      +
                    </span>
                  </div>
                ))}
              </div>

              <div className="tb-preset-section">
                <div className="tb-preset-title">Mẫu kiến trúc nhanh</div>
                <div className="tb-preset-grid">
                  <button
                    type="button"
                    className="tb-preset-btn"
                    onClick={() => applyPresetTopology('star')}
                  >
                    Sao chuẩn (8 Client)
                  </button>
                  <button
                    type="button"
                    className="tb-preset-btn"
                    onClick={() => applyPresetTopology('iot-stress')}
                  >
                    Cụm IoT / Non-IID
                  </button>
                  <button
                    type="button"
                    className="tb-preset-btn is-muted"
                    onClick={() => applyPresetTopology('clear')}
                  >
                    Làm trống lưới
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ==================== 2. VÙNG GIỮA: LƯỚI THIẾT KẾ 3D MỞ RỘNG VÔ TẬN ==================== */}
      <section
        ref={viewportRef}
        className={`tb-viewport ${isPanMode ? 'is-pan-ready' : ''} ${isPanning ? 'is-dragging' : ''}`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onWheel={handleWheel}
        onDragOver={handleCanvasDragOver}
        onDrop={handleCanvasDrop}
        aria-label="Không gian thiết kế mạng Federated Learning 3D"
      >
        <div className="tb-hud-badge">
          <div className="tb-hud-row">
            <span className={`tb-status-dot ${topologyStats.isValid ? 'is-ok' : 'is-warn'}`} />
            <strong>TOPOLOGY BUILDER • {algorithm}</strong>
            <span className="tb-zoom-pill">{Math.round(zoom * 100)}%</span>
          </div>
          <div className="tb-hud-subrow">
            <span>
              {topologyStats.serverCount} Server • {topologyStats.clientCount} Clients •{' '}
              {links.length} Liên kết • Tâm nhìn ({visibleGridBounds.camGrid.gx},{' '}
              {visibleGridBounds.camGrid.gy})
            </span>
            {topologyStats.isolatedCount > 0 && (
              <span className="tb-warn-text">
                ({topologyStats.isolatedCount} node chưa nối mạng)
              </span>
            )}
          </div>
        </div>

        <div className="sim-viewport-top-controls">
          <div className="sim-tool-pill">
            <button
              type="button"
              className="sim-tool-btn"
              onClick={onResetView}
              title="Đặt lại góc nhìn về tâm (0, 0)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <button
              type="button"
              className={`sim-tool-btn ${isPanMode ? 'is-active' : ''}`}
              onClick={() => setIsPanMode((prev) => !prev)}
              title="Kéo để di chuyển khung nhìn"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2v20" />
                <path d="M2 12h20" />
                <path d="M9 5l3-3 3 3" />
                <path d="M9 19l3 3 3-3" />
                <path d="M5 9l-3 3 3 3" />
                <path d="M19 9l3 3-3 3" />
              </svg>
            </button>
          </div>
        </div>

        <div className="sim-viewport-side-controls">
          <div className="sim-zoom-box">
            <button type="button" className="sim-zoom-btn" onClick={onZoomIn} title="Phóng to">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <div className="sim-zoom-divider" />
            <button type="button" className="sim-zoom-btn" onClick={onZoomOut} title="Thu nhỏ">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
          </div>

          <button
            type="button"
            className={`sim-fullscreen-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={handleToggleFullscreen}
            title="Toàn màn hình"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 9V5a1 1 0 011-1h4" />
              <path d="M20 9V5a1 1 0 00-1-1h-4" />
              <path d="M4 15v4a1 1 0 001 1h4" />
              <path d="M20 15v4a1 1 0 01-1 1h-4" />
            </svg>
          </button>
        </div>

        <div
          className="sim-iso-stage"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transition: isPanning || draggingNodeId ? 'none' : undefined,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${BASE_W} ${BASE_H}`}
            className="sim-iso-svg"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <radialGradient id="tb-grid-fade" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.28" />
              </radialGradient>

              {/* Mở rộng vùng clip của mask theo đúng kích thước tầm nhìn thực tế */}
              <mask
                id="tb-grid-mask"
                maskUnits="userSpaceOnUse"
                x={visibleGridBounds.camSvgX - visibleGridBounds.halfSvgW * 2}
                y={visibleGridBounds.camSvgY - visibleGridBounds.halfSvgH * 2}
                width={visibleGridBounds.halfSvgW * 4}
                height={visibleGridBounds.halfSvgH * 4}
              >
                <ellipse
                  cx={visibleGridBounds.camSvgX}
                  cy={visibleGridBounds.camSvgY}
                  rx={visibleGridBounds.halfSvgW * 1.6}
                  ry={visibleGridBounds.halfSvgH * 1.6}
                  fill="url(#tb-grid-fade)"
                />
              </mask>

              {DEVICE_CATALOG.map((item) => (
                <linearGradient key={item.type} id={`tb-cyl-${item.type}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={item.sideStart} />
                  <stop offset="55%" stopColor={item.topColor} stopOpacity="0.92" />
                  <stop offset="100%" stopColor={item.sideEnd} />
                </linearGradient>
              ))}

              <filter id="tb-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* 1. Lưới sàn đẳng cự mở rộng động theo vùng tầm nhìn */}
            <g mask="url(#tb-grid-mask)">
              {gxIndices.map((gx) => {
                const start = toIso(gx, visibleGridBounds.minGy);
                const end = toIso(gx, visibleGridBounds.maxGy);
                const isAxis = gx === 0;
                const isMajor = gx % 4 === 0;
                const strokeColor = isAxis
                  ? 'rgba(56, 189, 248, 0.36)'
                  : isMajor
                    ? 'rgba(199, 206, 238, 0.28)'
                    : 'rgba(199, 206, 238, 0.14)';

                return (
                  <line
                    key={`gx-${gx}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={strokeColor}
                    strokeWidth={isAxis ? '1.4' : isMajor ? '1.15' : '0.95'}
                  />
                );
              })}

              {gyIndices.map((gy) => {
                const start = toIso(visibleGridBounds.minGx, gy);
                const end = toIso(visibleGridBounds.maxGx, gy);
                const isAxis = gy === 0;
                const isMajor = gy % 4 === 0;
                const strokeColor = isAxis
                  ? 'rgba(56, 189, 248, 0.36)'
                  : isMajor
                    ? 'rgba(199, 206, 238, 0.28)'
                    : 'rgba(199, 206, 238, 0.14)';

                return (
                  <line
                    key={`gy-${gy}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={strokeColor}
                    strokeWidth={isAxis ? '1.4' : isMajor ? '1.15' : '0.95'}
                  />
                );
              })}
            </g>

            {/* Ô xem trước tọa độ khi kéo thả thiết bị */}
            {hoverGridCell && (
              <polygon
                points={buildDiamondPoints(hoverGridCell.gx, hoverGridCell.gy, 0.6)}
                fill={
                  isCellOccupied(hoverGridCell.gx, hoverGridCell.gy, draggingNodeId ?? undefined)
                    ? 'rgba(244, 63, 94, 0.25)'
                    : 'rgba(56, 189, 248, 0.25)'
                }
                stroke={
                  isCellOccupied(hoverGridCell.gx, hoverGridCell.gy, draggingNodeId ?? undefined)
                    ? '#FB7185'
                    : '#38BDF8'
                }
                strokeWidth="1.6"
              />
            )}

            {/* 2. Các đường kết nối mạng giữa các Node */}
            <g>
              {links.map((link) => {
                const src = nodes.find((n) => n.id === link.sourceId);
                const tgt = nodes.find((n) => n.id === link.targetId);
                if (!src || !tgt) return null;

                const p1 = toIso(src.gridX, src.gridY);
                const p2 = toIso(tgt.gridX, tgt.gridY);
                const spec = DEVICE_MAP[src.deviceType === 'server' ? tgt.deviceType : src.deviceType];
                const isSelected = selectedLinkId === link.id;
                const d = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;

                return (
                  <g
                    key={link.id}
                    className="tb-iso-link-hit"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLinkClick(link);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                    <path
                      d={d}
                      fill="none"
                      stroke={isSelected ? '#FFFFFF' : spec.lineColor}
                      strokeWidth={isSelected ? 2.8 : 1.6}
                      strokeOpacity={isSelected ? 1 : 0.72}
                      strokeDasharray="5 4"
                    />
                  </g>
                );
              })}
            </g>

            {/* 3. Các Node 3D trên lưới */}
            {[...nodes]
              .sort((a, b) => a.gridX + a.gridY - (b.gridX + b.gridY))
              .map((node) => {
                const pos = toIso(node.gridX, node.gridY);
                const spec = DEVICE_MAP[node.deviceType];
                const isSelected = selectedNodeId === node.id;
                const isPendingSrc = pendingSourceId === node.id;
                const isServer = node.deviceType === 'server';
                const badgeWidth = Math.max(96, node.label.length * 7.6 + 26);

                return (
                  <g
                    key={node.id}
                    className="tb-iso-node"
                    onPointerDown={(e) => handleNodePointerDown(e, node.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNodeClick(node);
                    }}
                    style={{ cursor: toolMode === 'select' ? 'grab' : 'pointer' }}
                  >
                    {isServer ? (
                      <>
                        <polygon
                          points={buildDiamondPoints(node.gridX, node.gridY, 1.3)}
                          fill="#171E31"
                          stroke={isSelected || isPendingSrc ? '#FFFFFF' : '#7C5CFF'}
                          strokeWidth={isSelected ? 2 : 1.5}
                        />
                        <path
                          d={`M ${pos.x - 40} ${pos.y - 10} L ${pos.x - 40} ${pos.y + 8} A 40 21 0 0 0 ${
                            pos.x + 40
                          } ${pos.y + 8} L ${pos.x + 40} ${pos.y - 10} Z`}
                          fill="#4338CA"
                        />
                        <ellipse cx={pos.x} cy={pos.y - 10} rx="40" ry="21" fill="#4F46E5" />
                        <path
                          d={`M ${pos.x - 29} ${pos.y - 25} L ${pos.x - 29} ${pos.y - 11} A 29 15 0 0 0 ${
                            pos.x + 29
                          } ${pos.y - 11} L ${pos.x + 29} ${pos.y - 25} Z`}
                          fill="#5B21B6"
                        />
                        <ellipse cx={pos.x} cy={pos.y - 25} rx="29" ry="15" fill="#6366F1" />
                        <path
                          d={`M ${pos.x - 19} ${pos.y - 38} L ${pos.x - 19} ${pos.y - 27} A 19 10 0 0 0 ${
                            pos.x + 19
                          } ${pos.y - 27} L ${pos.x + 19} ${pos.y - 38} Z`}
                          fill="#7C3AED"
                        />
                        <ellipse
                          cx={pos.x}
                          cy={pos.y - 38}
                          rx="19"
                          ry="10"
                          fill="#8B5CF6"
                          stroke="#DDD6FE"
                          strokeWidth="1.2"
                          filter="url(#tb-glow)"
                        />
                      </>
                    ) : (
                      <>
                        <polygon
                          points={buildDiamondPoints(node.gridX, node.gridY, 0.58)}
                          fill="#141B29"
                          stroke={isSelected || isPendingSrc ? '#FFFFFF' : spec.rimColor}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        <path
                          d={`M ${pos.x - 16} ${pos.y - 16} L ${pos.x - 16} ${pos.y - 2} A 16 9 0 0 0 ${
                            pos.x + 16
                          } ${pos.y - 2} L ${pos.x + 16} ${pos.y - 16} Z`}
                          fill={`url(#tb-cyl-${node.deviceType})`}
                        />
                        <ellipse
                          cx={pos.x}
                          cy={pos.y - 16}
                          rx="16"
                          ry="9"
                          fill={spec.topColor}
                          stroke="#FFFFFF"
                          strokeOpacity="0.45"
                          strokeWidth="0.9"
                          filter="url(#tb-glow)"
                        />
                      </>
                    )}

                    <g
                      transform={`translate(${pos.x - badgeWidth / 2}, ${
                        pos.y - (isServer ? 74 : 50)
                      })`}
                    >
                      <rect
                        width={badgeWidth}
                        height="22"
                        rx="5"
                        fill="#0B111E"
                        fillOpacity="0.94"
                        stroke={isSelected ? '#FFFFFF' : spec.rimColor}
                        strokeWidth={isSelected ? 1.4 : 1}
                      />
                      <circle cx="11" cy="11" r="3" fill={spec.topColor} />
                      <text
                        x="19"
                        y="14.5"
                        fill="#F1F5F9"
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="'Inter', sans-serif"
                        letterSpacing="0.04em"
                      >
                        {node.label}
                      </text>
                    </g>
                  </g>
                );
              })}
          </svg>
        </div>

        {/* Thanh công cụ nổi phía dưới khung thiết kế */}
        <div className="tb-bottom-dock" role="toolbar" aria-label="Công cụ thiết kế mạng">
          <div className="tb-tool-group">
            <button
              type="button"
              className={`tb-dock-btn ${toolMode === 'select' ? 'is-active' : ''}`}
              onClick={() => {
                setToolMode('select');
                setPendingSourceId(null);
              }}
              title="Chọn & Kéo vị trí Node"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 3l14 9-7 1.5L9 20 5 3z" />
              </svg>
              <span>Di chuyển</span>
            </button>

            <button
              type="button"
              className={`tb-dock-btn ${toolMode === 'connect' ? 'is-active' : ''}`}
              onClick={() => {
                setToolMode('connect');
                setPendingSourceId(null);
              }}
              title="Bấm 2 node để nối dây"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
              </svg>
              <span>{pendingSourceId ? 'Chọn node đích...' : 'Nối dây'}</span>
            </button>

            <button
              type="button"
              className={`tb-dock-btn is-danger ${toolMode === 'delete' ? 'is-active' : ''}`}
              onClick={() => {
                setToolMode('delete');
                setPendingSourceId(null);
              }}
              title="Bấm vào Node hoặc Dây để xóa"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6" />
              </svg>
              <span>Xóa</span>
            </button>
          </div>

          <div className="sim-playback-divider" />

          <button
            type="button"
            className="tb-apply-btn"
            disabled={!topologyStats.isValid}
            onClick={() => onApplyToSimulation(nodes, links, algorithm)}
            title={
              topologyStats.isValid
                ? 'Chuyển cấu trúc mạng này sang màn hình Giám sát 3D'
                : 'Cần ít nhất 1 Server, 1 Client và không có node bị ngắt kết nối'
            }
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4l14 8-14 8V4z" />
            </svg>
            <span>Áp dụng & Mô phỏng</span>
          </button>
        </div>
      </section>

      {/* ==================== 3. CỘT PHẢI: CẤU HÌNH NODE / LINK ==================== */}
      <aside className="tb-inspector-panel" aria-label="Cấu hình chi tiết">
        <div className="tb-inspector-top">
          <h2 className="tb-inspector-heading">Cấu hình kiến trúc</h2>

          <div className="tb-algo-card">
            <div className="tb-algo-row">
              <label htmlFor="fl-algo-select">Thuật toán tổng hợp</label>
              <select
                id="fl-algo-select"
                className="tb-select"
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value as AggregationAlgorithm)}
              >
                <option value="FedAvg">FedAvg (Chuẩn)</option>
                <option value="FedProx">FedProx (Chống lệch Non-IID)</option>
                <option value="FedNova">FedNova (Chuẩn hóa bước cục bộ)</option>
                <option value="Krum">Krum (Kháng nhiễu Byzantine)</option>
              </select>
            </div>

            <div className="tb-mini-stats">
              <div>
                <span>Tổng mẫu dữ liệu</span>
                <strong>{(topologyStats.totalSamples / 1000).toFixed(1)}k</strong>
              </div>
              <div>
                <span>Độ trễ tối đa</span>
                <strong>{topologyStats.maxLatency} ms</strong>
              </div>
            </div>
          </div>
        </div>

        {selectedNode ? (
          <div className="tb-config-card">
            <div className="tb-config-card-header">
              <span className="tb-config-eyebrow">Node Configuration</span>
              <span
                className="tb-role-pill"
                style={{
                  borderColor: DEVICE_MAP[selectedNode.deviceType].rimColor,
                  color: DEVICE_MAP[selectedNode.deviceType].topColor,
                }}
              >
                {DEVICE_MAP[selectedNode.deviceType].roleTag}
              </span>
            </div>

            <div className="tb-node-hero">
              <svg width="46" height="42" viewBox="0 0 56 50">
                <polygon
                  points="28,8 48,19 28,30 8,19"
                  fill="#141B29"
                  stroke={DEVICE_MAP[selectedNode.deviceType].rimColor}
                  strokeWidth="1.4"
                />
                <path
                  d="M 18 13 L 18 20 A 10 5.5 0 0 0 38 20 L 38 13 Z"
                  fill={DEVICE_MAP[selectedNode.deviceType].sideStart}
                />
                <ellipse
                  cx="28"
                  cy="13"
                  rx="10"
                  ry="5.5"
                  fill={DEVICE_MAP[selectedNode.deviceType].topColor}
                />
              </svg>
              <div className="tb-node-hero-info">
                <strong>{selectedNode.label}</strong>
                <span>ID: {selectedNode.id}</span>
              </div>
            </div>

            <div className="tb-form-box">
              <div className="tb-field">
                <label htmlFor="node-label-input">Tên định danh (Node Label)</label>
                <input
                  id="node-label-input"
                  type="text"
                  className="tb-input"
                  value={selectedNode.label}
                  onChange={(e) =>
                    updateSelectedNode({ label: e.target.value.toUpperCase().replace(/\s+/g, '_') })
                  }
                />
              </div>

              <div className="tb-field-row">
                <div className="tb-field">
                  <label htmlFor="node-ip-input">Địa chỉ IP</label>
                  <input
                    id="node-ip-input"
                    type="text"
                    className="tb-input"
                    value={selectedNode.ipAddress}
                    onChange={(e) => updateSelectedNode({ ipAddress: e.target.value })}
                  />
                </div>

                <div className="tb-field">
                  <label htmlFor="node-status-select">Trạng thái</label>
                  <select
                    id="node-status-select"
                    className="tb-select"
                    value={selectedNode.status}
                    onChange={(e) =>
                      updateSelectedNode({ status: e.target.value as 'online' | 'standby' })
                    }
                  >
                    <option value="online">Online</option>
                    <option value="standby">Standby</option>
                  </select>
                </div>
              </div>

              <div className="tb-field-row">
                <div className="tb-field">
                  <label>Tọa độ X</label>
                  <div className="tb-stepper">
                    <button
                      type="button"
                      onClick={() => updateSelectedNode({ gridX: selectedNode.gridX - 1 })}
                    >
                      -
                    </button>
                    <span>{selectedNode.gridX}</span>
                    <button
                      type="button"
                      onClick={() => updateSelectedNode({ gridX: selectedNode.gridX + 1 })}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="tb-field">
                  <label>Tọa độ Y</label>
                  <div className="tb-stepper">
                    <button
                      type="button"
                      onClick={() => updateSelectedNode({ gridY: selectedNode.gridY - 1 })}
                    >
                      -
                    </button>
                    <span>{selectedNode.gridY}</span>
                    <button
                      type="button"
                      onClick={() => updateSelectedNode({ gridY: selectedNode.gridY + 1 })}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="tb-field">
                <label htmlFor="node-latency-input">
                  Độ trễ mạng cơ sở: <strong>{selectedNode.latencyMs} ms</strong>
                </label>
                <input
                  id="node-latency-input"
                  type="range"
                  min={1}
                  max={120}
                  step={1}
                  className="tb-range"
                  value={selectedNode.latencyMs}
                  onChange={(e) => updateSelectedNode({ latencyMs: Number(e.target.value) })}
                />
              </div>

              {selectedNode.deviceType !== 'server' && (
                <>
                  <div className="tb-field">
                    <label htmlFor="node-dist-select">Phân phối dữ liệu cục bộ</label>
                    <select
                      id="node-dist-select"
                      className="tb-select"
                      value={selectedNode.dataDistribution}
                      onChange={(e) =>
                        updateSelectedNode({
                          dataDistribution: e.target.value as DataDistributionType,
                        })
                      }
                    >
                      <option value="IID">IID (Phân phối đồng nhất)</option>
                      <option value="Non-IID (α=0.3)">Non-IID (Lệch vừa • α=0.3)</option>
                      <option value="Non-IID (α=0.1)">Non-IID (Lệch mạnh • α=0.1)</option>
                    </select>
                  </div>

                  <div className="tb-field-row">
                    <div className="tb-field">
                      <label htmlFor="node-samples-input">Số mẫu (Samples)</label>
                      <input
                        id="node-samples-input"
                        type="number"
                        min={1000}
                        max={200000}
                        step={500}
                        className="tb-input"
                        value={selectedNode.samplesCount}
                        onChange={(e) =>
                          updateSelectedNode({ samplesCount: Math.max(0, Number(e.target.value)) })
                        }
                      />
                    </div>

                    <div className="tb-field">
                      <label htmlFor="node-dropout-input">Tỷ lệ rớt (%)</label>
                      <input
                        id="node-dropout-input"
                        type="number"
                        min={0}
                        max={80}
                        className="tb-input"
                        value={selectedNode.dropoutRate}
                        onChange={(e) =>
                          updateSelectedNode({
                            dropoutRate: Math.max(0, Math.min(80, Number(e.target.value))),
                          })
                        }
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="tb-config-actions">
              <button
                type="button"
                className="tb-duplicate-btn"
                onClick={() => handleDuplicateNode(selectedNode)}
              >
                Nhân bản Node
              </button>
              <button
                type="button"
                className="tb-delete-btn"
                onClick={() => handleDeleteNode(selectedNode.id)}
              >
                Xóa Node
              </button>
            </div>
          </div>
        ) : selectedLink ? (
          <div className="tb-config-card">
            <div className="tb-config-card-header">
              <span className="tb-config-eyebrow">Link Configuration</span>
              <span className="tb-role-pill">Kênh truyền</span>
            </div>

            <div className="tb-form-box">
              <div className="tb-field">
                <label>Tuyến kết nối</label>
                <div className="tb-link-endpoints">
                  <strong>{nodes.find((n) => n.id === selectedLink.sourceId)?.label}</strong>
                  <span>↔</span>
                  <strong>{nodes.find((n) => n.id === selectedLink.targetId)?.label}</strong>
                </div>
              </div>

              <div className="tb-field">
                <label htmlFor="link-bw-input">
                  Băng thông tối đa: <strong>{selectedLink.bandwidthMbps} Mbps</strong>
                </label>
                <input
                  id="link-bw-input"
                  type="range"
                  min={10}
                  max={1000}
                  step={10}
                  className="tb-range"
                  value={selectedLink.bandwidthMbps}
                  onChange={(e) => updateSelectedLink({ bandwidthMbps: Number(e.target.value) })}
                />
              </div>

              <div className="tb-field">
                <label htmlFor="link-lat-input">
                  Độ trễ đường truyền: <strong>{selectedLink.latencyMs} ms</strong>
                </label>
                <input
                  id="link-lat-input"
                  type="range"
                  min={1}
                  max={150}
                  step={1}
                  className="tb-range"
                  value={selectedLink.latencyMs}
                  onChange={(e) => updateSelectedLink({ latencyMs: Number(e.target.value) })}
                />
              </div>

              <div className="tb-field">
                <label htmlFor="link-loss-input">
                  Mất gói tin (Packet Loss): <strong>{selectedLink.packetLossPct}%</strong>
                </label>
                <input
                  id="link-loss-input"
                  type="range"
                  min={0}
                  max={15}
                  step={0.1}
                  className="tb-range"
                  value={selectedLink.packetLossPct}
                  onChange={(e) => updateSelectedLink({ packetLossPct: Number(e.target.value) })}
                />
              </div>
            </div>

            <button
              type="button"
              className="tb-delete-btn"
              onClick={() => handleDeleteLink(selectedLink.id)}
            >
              Xóa liên kết
            </button>
          </div>
        ) : (
          <div className="tb-empty-inspector">
            <p>Bấm vào một Node hoặc đường nối trên lưới 3D để tùy chỉnh thông số chi tiết.</p>
          </div>
        )}
      </aside>
    </div>
  );
}