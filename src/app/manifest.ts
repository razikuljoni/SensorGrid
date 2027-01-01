import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SensorGrid',
    short_name: 'SensorGrid',
    description:
      'Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for your sensors.',
    start_url: '/',
    display: 'standalone',
    background_color: '#070B13',
    theme_color: '#070B13',
    icons: [
      {
        src: '/logo.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
