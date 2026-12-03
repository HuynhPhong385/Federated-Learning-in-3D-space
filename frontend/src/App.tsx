import { useState } from 'react';
import { Login } from './pages/Login/Login';
import { SimulationMonitor } from './pages/SimulationMonitor/SimulationMonitor';
import type { UserSession } from './types/auth.types';

export function App() {
  const [session, setSession] = useState<UserSession | null>(null);

  if (!session) {
    return <Login onLoginSuccess={(userData) => setSession(userData)} />;
  }

  return <SimulationMonitor session={session} onLogout={() => setSession(null)} />;
}

export default App;
