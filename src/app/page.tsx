import { LandingNav } from '@/components/landing/landing-nav';
import { HeroSection } from '@/components/landing/hero-section';
import { ObjectModelSection } from '@/components/landing/object-model-section';
import { LiveDemoSection } from '@/components/landing/live-demo-section';
import { FeaturePreviewsSection } from '@/components/landing/feature-previews-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { SelfHostingFaqSection } from '@/components/landing/self-hosting-faq-section';
import { LandingMotionController } from '@/components/landing/motion-controller';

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
    <div id="top" className="min-h-screen flex flex-col bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingNav />
      <main id="main-content" className="flex-1">
        <HeroSection />
        <ObjectModelSection />
        <LiveDemoSection />
        <FeaturePreviewsSection />
        <HowItWorksSection />
        <SelfHostingFaqSection />
      </main>
      <LandingMotionController />
    </div>
  );
}
