
import React, { useState, useEffect } from 'react';
import { Credentials } from '../types';
import { authenticateUser } from '../services/api';
import { Tv, Key, Globe, User, LogIn, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react';

interface LoginFormProps {
  onLoginSuccess: (creds: Credentials) => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onLoginSuccess }) => {
  const [formData, setFormData] = useState<Credentials>({
    profileName: '',
    url: '',
    username: '',
    password: '',
    useProxy: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mixedContentWarning, setMixedContentWarning] = useState(false);

  // Check for Mixed Content issues (HTTPS site trying to access HTTP API)
  useEffect(() => {
    if (window.location.protocol === 'https:' && formData.url.startsWith('http:') && !formData.useProxy) {
      setMixedContentWarning(true);
    } else {
      setMixedContentWarning(false);
    }
  }, [formData.url, formData.useProxy]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      // 1. Authenticate against API
      const authResponse = await authenticateUser(formData);
      
      // Double check auth status (though authenticateUser throws if 0)
      if (authResponse.user_info && Number(authResponse.user_info.auth) === 1) {
        // 2. If success, pass credentials up to App to be saved in localStorage
        onLoginSuccess(formData);
      } else {
        setError("Authentication failed. Check your username/password.");
      }
    } catch (err: any) {
        // Handle common connectivity issues (CORS, mixed content, 404)
        const msg = err instanceof Error ? err.message : "Connection failed";
        // Friendly error for Mixed Content (HTTPS -> HTTP) or CORS
        if (msg.includes("Failed to fetch") || msg.includes("Network")) {
             setError("Network Error: Could not connect to server. Ensure the URL is correct. Try enabling the 'Use CORS Proxy' option below if you are on Vercel.");
        } else {
             setError(`Error: ${msg}`);
        }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[url('https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=2000&auto=format&fit=crop')] bg-cover bg-center">
      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm"></div>
      
      <div className="relative w-full max-w-md bg-slate-800/90 border border-slate-700 p-8 rounded-2xl shadow-2xl">
        <div className="flex flex-col items-center mb-8">
            <div className="p-3 bg-emerald-500/10 rounded-full mb-4 border border-emerald-500/20">
                <Tv className="w-10 h-10 text-emerald-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">XTREAM Player</h1>
            <p className="text-slate-400 text-sm">Enter your IPTV credentials to continue</p>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs sm:text-sm text-center">
            {error}
          </div>
        )}

        {mixedContentWarning && !error && (
          <div className="mb-6 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-yellow-400 text-xs sm:text-sm flex gap-2 items-start">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              <b>Warning:</b> You are using HTTPS but connecting to HTTP. 
              Please check <b>"Use CORS Proxy"</b> below to avoid connection errors.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Profile Name</label>
            <div className="relative">
              <input
                name="profileName"
                type="text"
                placeholder="My Playlist"
                value={formData.profileName}
                onChange={handleChange}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition"
                required
              />
              <User className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Provider URL</label>
            <div className="relative">
              <input
                name="url"
                type="url"
                placeholder="http://example.com:8080"
                value={formData.url}
                onChange={handleChange}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition"
                required
              />
              <Globe className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Username</label>
            <div className="relative">
              <input
                name="username"
                type="text"
                placeholder="username"
                value={formData.username}
                onChange={handleChange}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition"
                required
              />
              <User className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Password</label>
            <div className="relative">
              <input
                name="password"
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition"
                required
              />
              <Key className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="flex items-center gap-3 py-2 px-3 bg-slate-900/30 rounded-lg border border-slate-700/50">
             <input
               type="checkbox"
               id="useProxy"
               name="useProxy"
               checked={formData.useProxy}
               onChange={handleChange}
               className="w-4 h-4 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500 bg-slate-800"
             />
             <label htmlFor="useProxy" className="text-sm text-slate-300 flex items-center gap-2 cursor-pointer select-none">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Use CORS Proxy (Fixes Vercel Errors)</span>
             </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-6 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg shadow-lg shadow-emerald-900/20 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Authenticating...
              </>
            ) : (
              <>
                <LogIn className="w-5 h-5" /> Connect to Server
              </>
            )}
          </button>
        </form>
      </div>

      <footer className="relative mt-8 text-slate-400/60 text-sm font-medium backdrop-blur-sm bg-slate-900/30 px-4 py-2 rounded-full border border-slate-700/30">
        Desenvolvido por Luan Souza de Siqueira
      </footer>
    </div>
  );
};

export default LoginForm;
