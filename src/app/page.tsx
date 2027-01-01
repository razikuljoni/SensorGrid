import { LandingRedesign } from '@/components/landing/landing-redesign';

export default function LandingPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'SensorGrid',
        url: 'https://sensor-grid-gamma.vercel.app',
      },
      {
        '@type': 'WebSite',
        name: 'SensorGrid',
        url: 'https://sensor-grid-gamma.vercel.app',
      },
      {
        '@type': 'SoftwareApplication',
        name: 'SensorGrid',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, Windows',
        license: 'https://opensource.org/licenses/MIT',
        url: 'https://sensor-grid-gamma.vercel.app',
      },
    ],
  };

  return (
    <div id="top" className="min-h-screen bg-sg-canvas text-sg-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingRedesign />
    </div>
  );
}
