import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms — SensorGrid',
  description: 'License and demo terms for SensorGrid.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-foreground sm:px-6">
      <Link href="/" className="font-mono text-xs text-primary hover:underline">
        ← Back to SensorGrid
      </Link>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Terms</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-text-secondary">
        <p>
          SensorGrid is free and open-source software released under the MIT License. There is no
          paid plan, subscription, or commercial warranty.
        </p>
        <p>
          The hosted demo environment runs simulated devices only. Do not rely on the public demo
          workspace to store persistent or production telemetry.
        </p>
      </div>
    </main>
  );
}
