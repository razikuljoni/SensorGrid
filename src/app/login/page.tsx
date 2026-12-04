'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@sensorgrid.local');
  const [password, setPassword] = useState('••••••••••••');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error('Invalid credentials');
      toast.success('Signed in successfully', { description: 'Welcome back, Operator.' });
      router.push('/app');
    } catch {
      toast.error('Authentication failed', { description: 'Please check your credentials or use demo mode.' });
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = () => {
    toast.success('Entering Demo Mode', { description: 'Simulated read-only devices active.' });
    router.push('/app?demo=true');
  };

  return (
    <div className="bg-surface text-on-surface font-body min-h-screen flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-surface-container-low border border-outline-variant rounded-xl p-8 flex flex-col gap-6 shadow-xl">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-11 h-11 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-md">
              <span className="material-symbols-outlined text-[24px]">grid_view</span>
            </div>
            <h1 className="font-headline text-xl font-semibold text-on-surface">Sign in to SensorGrid</h1>
            <p className="font-body text-xs text-on-surface-variant">Connect. Observe. Automate.</p>
          </div>

          {/* Credentials Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-medium text-on-surface">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@sensorgrid.local"
                autoComplete="email"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-colors"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-medium text-on-surface">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-colors"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-on-primary border border-primary hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent transition-colors mt-1 font-medium text-sm"
            >
              <span>Sign in</span>
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-outline-variant"></div>
            <span className="font-label text-xs text-outline">or</span>
            <div className="flex-1 h-px bg-outline-variant"></div>
          </div>

          {/* Demo Entry */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={handleDemo}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-surface-container text-on-surface border border-accent/50 hover:bg-surface-container-high hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent transition-colors"
            >
              <span className="material-symbols-outlined text-accent text-[18px]" aria-hidden="true">play_arrow</span>
              <span className="text-sm font-medium">Enter the live demo — no account needed</span>
            </button>
            <p className="font-body text-xs text-on-surface-variant">Demo uses simulated devices</p>
          </div>
        </div>
      </main>

      <footer className="py-6 px-6 flex items-center justify-center gap-6 border-t border-outline-variant bg-surface-container-lowest text-xs">
        <Link href="/" className="text-on-surface-variant hover:text-on-surface">Docs</Link>
        <span className="text-outline-variant" aria-hidden="true">·</span>
        <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="text-on-surface-variant hover:text-on-surface">GitHub</a>
      </footer>
    </div>
  );
}
