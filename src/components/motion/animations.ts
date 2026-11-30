import type { Transition, Variants } from 'framer-motion';

/** Shared easing for all UI motion (fast out, gentle settle). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const pageTransition: Transition = { duration: 0.22, ease: EASE_OUT };

/** Route and block entrances: short vertical rise + fade. */
export const fadeUp: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: pageTransition },
  exit: { opacity: 0, y: -6, transition: { duration: 0.14, ease: EASE_OUT } },
};

/** Wizard / auth step changes: horizontal slide matching the old CSS keyframe. */
export const stepIn: Variants = {
  initial: { opacity: 0, x: 14 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } },
  exit: { opacity: 0, x: -10, transition: { duration: 0.15, ease: EASE_OUT } },
};

/** Small surface reveals (cards, feedback, dashboard tiles). */
export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 6 },
  animate: { opacity: 1, scale: 1, y: 0, transition: pageTransition },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: EASE_OUT } },
};

/** Staggered lists: pair with a parent using `staggerChildren`. */
export const listItem: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: pageTransition },
};

export const stagger = (staggerChildren = 0.045): Variants => ({
  initial: {},
  animate: { transition: { staggerChildren } },
});
