import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — SensorGrid',
  description: 'How SensorGrid handles cookies and telemetry data.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-foreground sm:px-6">
      <Link href="/" className="font-mono text-xs text-primary hover:underline">
        ← Back to SensorGrid
      </Link>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-text-secondary">
        <p>
          This site sets no tracking cookies and includes no third-party analytics or advertising
          scripts.
        </p>
        <p>
          When you open the interactive demo (<code className="font-mono">/app?demo=true</code>),
          SensorGrid may store a <code className="font-mono">sg_demo</code> session cookie for 24
          hours so the simulated demo workspace stays consistent across reloads.
        </p>
        <p>
          When you self-host SensorGrid on your own network, all device telemetry, alert rules,
          and automation logs stay in your own database.
        </p>
      </div>
    </main>
  );
}
