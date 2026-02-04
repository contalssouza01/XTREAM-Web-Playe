import React, { useState, useEffect } from 'react';
import LoginForm from './components/LoginForm';
import Dashboard from './components/Dashboard';
import { Credentials } from './types';

const STORAGE_KEY = 'xtream_player_creds';

function App() {
  // Inicialização "Preguiçosa" (Lazy):
  // O React executa isso apenas uma vez na inicialização.
  // Lemos o localStorage IMEDIATAMENTE. Se tiver dados, o usuário já começa logado.
  const [user, setUser] = useState<Credentials | null>(() => {
    if (typeof window === 'undefined') return null; // Segurança para SSR (Next.js/Vercel)
    
    try {
      const storedCreds = localStorage.getItem(STORAGE_KEY);
      if (storedCreds) {
        const parsed = JSON.parse(storedCreds);
        // Validação básica para garantir que os dados não estão corrompidos
        if (parsed && parsed.url && parsed.username && parsed.password) {
           console.log("Sessão restaurada para:", parsed.username);
           return parsed;
        }
      }
    } catch (e) {
      console.error("Erro ao ler localStorage:", e);
      // Se der erro ao ler (JSON inválido), limpamos para evitar travar o app
      localStorage.removeItem(STORAGE_KEY);
    }
    return null;
  });

  // Efeito para sincronizar qualquer mudança de estado com o LocalStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [user]);

  const handleLoginSuccess = (creds: Credentials) => {
    setUser(creds);
    // O useEffect acima cuidará de salvar no localStorage automaticamente
  };

  const handleLogout = () => {
    setUser(null);
    // O useEffect acima cuidará de remover do localStorage automaticamente
  };

  // Renderização condicional simples
  return (
    <div className="antialiased text-slate-100 bg-slate-900 min-h-screen">
      {!user ? (
        <LoginForm onLoginSuccess={handleLoginSuccess} />
      ) : (
        <Dashboard user={user} onLogout={handleLogout} />
      )}
    </div>
  );
}

export default App;