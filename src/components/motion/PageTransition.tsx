import type { ReactNode } from 'react';
import { m } from 'framer-motion';
import { fadeUp } from './animations.js';

/** Animated route content. Key this by pathname inside an AnimatePresence. */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <m.div
      variants={fadeUp}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className ?? 'w-full'}
    >
      {children}
    </m.div>
  );
}
