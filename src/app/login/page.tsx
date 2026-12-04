'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState('operator@sensorgrid.dev');
  const [password, setPassword] = React.useState('••••••••');
  const [loading, setLoading] = React.useState(false);

  const handleLogin = async (e: React.FormEvent) => {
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
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto size-12 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-primary text-lg">
            SG
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Sign in to SensorGrid</h1>
          <p className="text-sm text-text-muted">IoT Device Intelligence & Automation Platform</p>
        </div>

        <Card className="border-border">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Credentials</CardTitle>
            <CardDescription>Enter your workspace credentials or launch the live demo.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-text-secondary">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 size-4 text-text-muted" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-text-secondary">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 size-4 text-text-muted" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full gap-2" disabled={loading}>
                Sign In <ArrowRight className="size-4" />
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-text-muted font-mono">or</span>
              </div>
            </div>

            <Button onClick={handleDemo} variant="outline" className="w-full gap-2 border-primary/30 hover:bg-primary/5">
              <ShieldCheck className="size-4 text-primary" /> Enter the live demo — no account needed
            </Button>
          </CardContent>
        </Card>

        <div className="text-center text-xs text-text-muted">
          <Link href="/" className="hover:underline">← Back to landing page</Link>
        </div>
      </div>
    </div>
  );
}
