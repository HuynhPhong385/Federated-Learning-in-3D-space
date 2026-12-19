import { useState, type FormEvent } from 'react';
import type { WsConnectionStatus, WsProtocol } from '../../../hooks/useFlWebSocket';
import type { TelemetryMode } from '../../../hooks/useTelemetryMetrics';
import './LiveConnectionBar.css';

const MIDDLEWARE_PRESET_URL = 'ws://localhost:8000/ws';
const GENERATOR_PRESET_URL = 'ws://127.0.0.1:8765';

interface LiveConnectionBarProps {
  mode: TelemetryMode;
  onChangeMode: (nextMode: TelemetryMode) => void;
  wsUrl: string;
  onChangeWsUrl: (nextUrl: string) => void;
  status: WsConnectionStatus;
  protocol: WsProtocol;
  lastError: string | null;
  eventCount: number;
  reconnectAttempt: number;
  onReconnect: () => void;
  onResetLive: () => void;
}

function getStatusLabel(
  mode: TelemetryMode,
  status: WsConnectionStatus,
  reconnectAttempt: number,
): string {
  if (mode === 'mock') return 'Chế độ Mock nội bộ';
  switch (status) {
    case 'connected':
      return 'Live WS đã kết nối';
    case 'connecting':
      return 'Đang kết nối WS...';
    case 'reconnecting':
      return `Đang thử lại (#${reconnectAttempt})...`;
    case 'error':
      return 'Lỗi kết nối WS';
    default:
      return 'Chờ kết nối WS';
  }
}

export function LiveConnectionBar({
  mode,
  onChangeMode,
  wsUrl,
  onChangeWsUrl,
  status,
  protocol,
  lastError,
  eventCount,
  reconnectAttempt,
  onReconnect,
  onResetLive,
}: LiveConnectionBarProps) {
  const [urlDraft, setUrlDraft] = useState(wsUrl);

  const applyUrl = (nextUrl: string) => {
    const trimmed = nextUrl.trim();
    if (!trimmed) return;
    setUrlDraft(trimmed);
    if (trimmed === wsUrl) {
      onReconnect();
    } else {
      onChangeWsUrl(trimmed);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyUrl(urlDraft);
  };

  const dotClass = mode === 'mock' ? 'is-mock' : `is-${status}`;
  const protocolLabel =
    protocol === 'middleware'
      ? 'Middleware (subscribe)'
      : protocol === 'raw'
        ? 'Raw stream'
        : 'Chưa nhận gói';

  return (
    <div className="live-conn-card">
      <div className="live-conn-top">
        <div className="live-conn-status">
          <span className={`live-conn-dot ${dotClass}`} />
          <span>{getStatusLabel(mode, status, reconnectAttempt)}</span>
        </div>

        <div className="live-conn-mode-switch" role="tablist" aria-label="Nguồn telemetry">
          <button
            type="button"
            className={`live-conn-mode-btn ${mode === 'mock' ? 'is-active' : ''}`}
            onClick={() => onChangeMode('mock')}
          >
            Mock
          </button>
          <button
            type="button"
            className={`live-conn-mode-btn is-live ${mode === 'live' ? 'is-active' : ''}`}
            onClick={() => onChangeMode('live')}
          >
            Live WS
          </button>
        </div>
      </div>

      {mode === 'live' && (
        <>
          <div className="live-conn-meta">
            <span>{protocolLabel}</span>
            <span>{eventCount} sự kiện</span>
          </div>

          <div className="live-conn-presets">
            <button
              type="button"
              className={`live-conn-chip ${wsUrl === MIDDLEWARE_PRESET_URL ? 'is-active' : ''}`}
              onClick={() => applyUrl(MIDDLEWARE_PRESET_URL)}
            >
              Middleware :8000
            </button>
            <button
              type="button"
              className={`live-conn-chip ${wsUrl === GENERATOR_PRESET_URL ? 'is-active' : ''}`}
              onClick={() => applyUrl(GENERATOR_PRESET_URL)}
            >
              Generator :8765
            </button>
          </div>

          <form className="live-conn-url-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="live-conn-url-input"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="ws://localhost:8000/ws"
              aria-label="Địa chỉ WebSocket"
            />
            <button type="submit" className="live-conn-action-btn" title="Kết nối / Thử lại">
              Nối lại
            </button>
            <button
              type="button"
              className="live-conn-action-btn"
              onClick={onResetLive}
              title="Xóa lịch sử live hiện tại"
            >
              Xóa
            </button>
          </form>

          {lastError && <div className="live-conn-error">{lastError}</div>}
        </>
      )}
    </div>
  );
}