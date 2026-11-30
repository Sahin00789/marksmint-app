import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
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
    <motion.div
      variants={fadeUp}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className ?? 'w-full'}
    >
      {children}
    </motion.div>
  );
}
