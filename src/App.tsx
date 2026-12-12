import { useEffect, useState } from 'react';
import type { UserDTO } from './shared/types.ts';
import { authApi } from './lib/api.ts';
import { AuthView } from './components/AuthView.tsx';
import { Dashboard } from './components/Dashboard.tsx';

export default function App() {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then(({ user: currentUser }) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <span className="text-lg font-semibold tracking-tight text-zinc-950">
            Clearlist
          </span>
          <p className="text-sm text-zinc-500">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={(nextUser) => setUser(nextUser)} />;
  }

  return <Dashboard user={user} onSignedOut={() => setUser(null)} />;
}
