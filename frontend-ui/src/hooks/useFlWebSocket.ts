import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlEventV1 } from './useTelemetryMetrics';

export type WsConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export type WsProtocol = 'unknown' | 'middleware' | 'raw';

interface UseFlWebSocketOptions {
  enabled: boolean;
  url: string;
  topic?: string;
  onEvent: (event: FlEventV1) => void;
}

const VALID_EVENTS = new Set<string>(['round_start', 'client_step', 'round_end']);
const VALID_PHASES = new Set<string>(['train', 'evaluate', 'round']);
const VALID_STATUSES = new Set<string>([
  'started',
  'training',
  'uploading',
  'evaluating',
  'online',
  'failed',
  'completed',
]);

const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 10000];
const PING_INTERVAL_MS = 25000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Kiểm tra đúng chuẩn fl-event/v1 (kể cả ràng buộc oneOf trong fl_event.schema.json) */
export function isFlEventV1(value: unknown): value is FlEventV1 {
  if (!isPlainObject(value)) return false;
  if (value.schema !== 'fl-event/v1') return false;

  const { event, server_round, phase, status, node_id, metrics, timestamp } = value;
  if (typeof event !== 'string' || !VALID_EVENTS.has(event)) return false;
  if (typeof phase !== 'string' || !VALID_PHASES.has(phase)) return false;
  if (typeof status !== 'string' || !VALID_STATUSES.has(status)) return false;
  if (typeof server_round !== 'number' || !Number.isInteger(server_round) || server_round < 1) {
    return false;
  }
  if (
    node_id !== null &&
    (typeof node_id !== 'number' || !Number.isInteger(node_id) || node_id < 0)
  ) {
    return false;
  }
  if (!isPlainObject(metrics)) return false;
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp) || timestamp < 0) {
    return false;
  }

  if (event === 'round_start') {
    return phase === 'train' && status === 'started' && node_id === null;
  }
  if (event === 'round_end') {
    return phase === 'round' && status === 'completed' && node_id === null;
  }
  if (phase === 'train') {
    return (
      typeof node_id === 'number' &&
      (status === 'training' || status === 'uploading' || status === 'failed')
    );
  }
  if (phase === 'evaluate') {
    return (
      typeof node_id === 'number' &&
      (status === 'evaluating' || status === 'online' || status === 'failed')
    );
  }
  return false;
}

export function useFlWebSocket({
  enabled,
  url,
  topic = 'fl_events',
  onEvent,
}: UseFlWebSocketOptions) {
  const [status, setStatus] = useState<WsConnectionStatus>('idle');
  const [protocol, setProtocol] = useState<WsProtocol>('unknown');
  const [lastError, setLastError] = useState<string | null>(null);
  const [eventCount, setEventCount] = useState<number>(0);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState<number>(0);
  const [manualNonce, setManualNonce] = useState<number>(0);

  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const reconnectNow = useCallback(() => {
    setLastError(null);
    setManualNonce((n) => n + 1);
  }, []);

  const resetCounters = useCallback(() => {
    setEventCount(0);
    setLastEventAt(null);
    setLastError(null);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      return undefined;
    }

    let disposed = false;
    let activeSocket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempt = 0;

    const clearTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const emitValidEvent = (candidate: unknown) => {
      if (!isFlEventV1(candidate)) return;
      setEventCount((prev) => prev + 1);
      setLastEventAt(Date.now());
      onEventRef.current(candidate);
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
      attempt += 1;
      setReconnectAttempt(attempt);
      setStatus('reconnecting');
      reconnectTimer = window.setTimeout(() => {
        if (!disposed) {
          connect();
        }
      }, delay);
    };

    const connect = () => {
      clearTimers();
      setStatus(attempt > 0 ? 'reconnecting' : 'connecting');
      setProtocol('unknown');

      let ws: WebSocket;
      try {
        ws = new WebSocket(trimmedUrl);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'URL WebSocket không hợp lệ';
        setStatus('error');
        setLastError(message);
        scheduleReconnect();
        return;
      }

      activeSocket = ws;

      ws.onopen = () => {
        if (disposed || activeSocket !== ws) return;
        attempt = 0;
        setReconnectAttempt(0);
        setLastError(null);
        setStatus('connected');
      };

      ws.onmessage = (evt) => {
        if (disposed || activeSocket !== ws) return;
        if (typeof evt.data !== 'string') return;

        let parsed: unknown;
        try {
          parsed = JSON.parse(evt.data);
        } catch {
          return;
        }

        if (!isPlainObject(parsed)) return;

        // 1. Giao thức middleware/main.py: welcome -> subscribe -> { type: "event", payload }
        if (parsed.type === 'welcome') {
          setProtocol('middleware');
          try {
            ws.send(JSON.stringify({ action: 'subscribe', topic }));
          } catch {
            // onclose sẽ xử lý reconnect
          }
          if (pingTimer === null) {
            pingTimer = window.setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                try {
                  ws.send(JSON.stringify({ action: 'ping' }));
                } catch {
                  // bỏ qua lỗi gửi ping
                }
              }
            }, PING_INTERVAL_MS);
          }
          return;
        }

        if (parsed.type === 'event') {
          setProtocol('middleware');
          if (parsed.topic === topic) {
            emitValidEvent(parsed.payload);
          }
          return;
        }

        if (parsed.type === 'error') {
          const msg =
            typeof parsed.payload === 'string'
              ? parsed.payload
              : 'Middleware báo lỗi gói tin';
          setLastError(msg);
          return;
        }

        if (parsed.type === 'ack') {
          return;
        }

        // 2. Giao thức raw trực tiếp từ scripts/mock_telemetry_generator.py (:8765)
        if (isFlEventV1(parsed)) {
          setProtocol('raw');
          emitValidEvent(parsed);
        }
      };

      ws.onerror = () => {
        if (disposed || activeSocket !== ws) return;
        setStatus('error');
        setLastError(`Không kết nối được ${trimmedUrl}`);
      };

      ws.onclose = () => {
        if (disposed || activeSocket !== ws) return;
        clearTimers();
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      disposed = true;
      clearTimers();
      if (activeSocket) {
        activeSocket.onopen = null;
        activeSocket.onmessage = null;
        activeSocket.onerror = null;
        activeSocket.onclose = null;
        if (
          activeSocket.readyState === WebSocket.CONNECTING ||
          activeSocket.readyState === WebSocket.OPEN
        ) {
          activeSocket.close();
        }
        activeSocket = null;
      }
    };
  }, [enabled, url, topic, manualNonce]);

  return {
    status: enabled ? status : ('idle' as WsConnectionStatus),
    protocol: enabled ? protocol : ('unknown' as WsProtocol),
    lastError: enabled ? lastError : null,
    eventCount: enabled ? eventCount : 0,
    lastEventAt: enabled ? lastEventAt : null,
    reconnectAttempt: enabled ? reconnectAttempt : 0,
    reconnectNow,
    resetCounters,
  };
}