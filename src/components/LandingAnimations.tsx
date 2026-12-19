"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Subtle GSAP fade-and-rise for below-the-fold landing sections only.
 * Hero content is never hidden before JS runs.
 * Disabled automatically when prefers-reduced-motion is set.
 */
export function LandingAnimations() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const sections = gsap.utils.toArray<HTMLElement>(".landing-reveal");
    if (!sections.length) return;

    const ctx = gsap.context(() => {
      sections.forEach((section) => {
        gsap.fromTo(
          section,
          { opacity: 0.92, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.34,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: section,
              start: "top 92%",
              once: true,
            },
          }
        );
      });
    });

    return () => ctx.revert();
  }, []);

  return null;
}
