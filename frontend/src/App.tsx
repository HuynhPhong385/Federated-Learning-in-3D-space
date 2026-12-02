import { useState } from 'react';
import { Login } from './pages/Login/Login';
import type { UserSession } from './types/auth.types';

export function App() {
  const [session, setSession] = useState<UserSession | null>(null);

  if (!session) {
    return <Login onLoginSuccess={(userData) => setSession(userData)} />;
  }

  return (
    <div style={{ padding: '2rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '1rem',
          borderBottom: '1px solid #334155',
        }}
      >
        <div>
          <h3>Không gian Giám sát 3D — {session.clusterId}</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
            Tài khoản: {session.username} ({session.role})
          </p>
        </div>
        <button
          onClick={() => setSession(null)}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#1e293b',
            color: '#f1f5f9',
            border: '1px solid #334155',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Đăng xuất
        </button>
      </header>
      <main style={{ marginTop: '2rem', color: '#94a3b8' }}>
        Đăng nhập thành công. Khu vực này sẽ tích hợp khung nhìn 3D và bảng điều khiển HUD.
      </main>
    </div>
  );
}

export default App;