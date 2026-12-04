'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Lock, Mail, ArrowRight, ShieldCheck, Radio, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState('operator@sensorgrid.dev');
  const [password, setPassword] = React.useState('••••••••');
  const [loading, setLoading] = React.useState(false);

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
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[500px] bg-primary/10 blur-[120px] rounded-full pointer-events-none -z-10" />

      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto size-14 rounded-2xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/40 flex items-center justify-center shadow-lg">
            <Radio className="size-6 text-primary animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Sign in to SensorGrid</h1>
          <p className="text-sm text-text-muted">IoT Device Intelligence & Automation Platform</p>
        </div>

        <Card className="border-border/80 bg-card shadow-xl backdrop-blur">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Workspace Credentials</span>
              <span className="text-[10px] font-mono text-success bg-success/10 px-2 py-0.5 rounded border border-success/30 flex items-center gap-1">
                <CheckCircle2 className="size-3" /> Secure SSL
              </span>
            </CardTitle>
            <CardDescription>Enter your operator account credentials or launch instant demo mode.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-text-secondary">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 size-4 text-text-muted" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-9 h-10 bg-surface"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-text-secondary">Password</label>
                  <span className="text-[10px] text-text-muted">7-day active session</span>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 size-4 text-text-muted" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 h-10 bg-surface"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full h-10 gap-2 font-semibold bg-primary hover:bg-primary/90 shadow-sm" disabled={loading}>
                Sign In <ArrowRight className="size-4" />
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-text-muted font-mono">or instant access</span>
              </div>
            </div>

            <Button onClick={handleDemo} variant="outline" className="w-full h-10 gap-2 border-primary/30 hover:bg-primary/10 font-medium">
              <ShieldCheck className="size-4 text-primary" /> Enter Live Demo — No Account Needed
            </Button>
          </CardContent>
        </Card>

        <div className="text-center text-xs text-text-muted">
          <Link href="/" className="hover:underline text-text-secondary hover:text-foreground">← Back to landing page</Link>
        </div>
      </div>
    </div>
  );
}
