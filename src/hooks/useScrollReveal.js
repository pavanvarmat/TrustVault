import { useEffect } from 'react';

/**
 * Observes elements matching `[data-reveal]` and marks them `.is-revealed`
 * as they enter the viewport for smooth, staggered entrance animations.
 */
export function useScrollReveal(selector = '[data-reveal]') {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const elements = Array.from(document.querySelectorAll(selector));
    if (!elements.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-revealed'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -30px 0px',
      }
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [selector]);
}
