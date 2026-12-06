'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function LandingMotionController() {
  React.useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });

    let lenis: Lenis | null = null;
    let tickerFn: ((time: number) => void) | null = null;

    const destroyLenis = () => {
      if (tickerFn) {
        gsap.ticker.remove(tickerFn);
        tickerFn = null;
      }
      if (lenis) {
        lenis.destroy();
        lenis = null;
      }
    };

    const mm = gsap.matchMedia();

    // Reduced-motion branch FIRST: no pin, no scrub, no Lenis, short opacity fade only.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      destroyLenis();
      const targets = gsap.utils.toArray<HTMLElement>(
        '[data-hero-preview], [data-hero-callout]'
      );
      if (targets.length > 0) {
        gsap.fromTo(
          targets,
          { opacity: 0.85 },
          { opacity: 1, duration: 0.25, ease: 'power1.out', clearProps: 'opacity' }
        );
      }
      return () => {
        destroyLenis();
      };
    });

    // Full motion branch
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      lenis = new Lenis({
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);

      tickerFn = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);

      // One pin: hero preview + sequential callout reveal on desktop
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
      const previewEl = document.querySelector<HTMLElement>('[data-hero-preview]');
      const callouts = gsap.utils.toArray<HTMLElement>('[data-hero-callout]');

      if (isDesktop && previewEl && callouts.length > 0) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: previewEl,
            start: 'top 110px',
            end: '+=280',
            pin: true,
            scrub: 0.7,
            anticipatePin: 1,
          },
        });
        tl.fromTo(
          callouts,
          { opacity: 0.9, y: 10 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.25,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      }

      // Feature cards: staggered batch on tablet/desktop only
      if (window.matchMedia('(min-width: 768px)').matches) {
        const featureCards = gsap.utils.toArray<HTMLElement>('[data-feature-card]');
        if (featureCards.length > 0) {
          ScrollTrigger.batch(featureCards, {
            start: 'top 88%',
            once: true,
            onEnter: (batch) => {
              gsap.fromTo(
                batch,
                { opacity: 0, y: 18 },
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.45,
                  stagger: 0.08,
                  ease: 'power2.out',
                  clearProps: 'transform,opacity',
                }
              );
            },
          });
        }
      }

      // Alert sequence steps: gentle stagger
      const alertSteps = gsap.utils.toArray<HTMLElement>('[data-alert-step]');
      if (alertSteps.length > 0) {
        ScrollTrigger.batch(alertSteps, {
          start: 'top 90%',
          once: true,
          onEnter: (batch) => {
            gsap.fromTo(
              batch,
              { opacity: 0.3, y: 10 },
              {
                opacity: 1,
                y: 0,
                duration: 0.35,
                stagger: 0.1,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          },
        });
      }

      // How-it-works steps: fade up in order, no pin
      const howSteps = gsap.utils.toArray<HTMLElement>('[data-how-step]');
      if (howSteps.length > 0) {
        ScrollTrigger.batch(howSteps, {
          start: 'top 88%',
          once: true,
          onEnter: (batch) => {
            gsap.fromTo(
              batch,
              { opacity: 0.2, y: 14 },
              {
                opacity: 1,
                y: 0,
                duration: 0.4,
                stagger: 0.1,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          },
        });
      }

      return () => {
        destroyLenis();
      };
    });

    return () => {
      mm.revert();
      destroyLenis();
    };
  }, []);

  return null;
}
