import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

/** Framer Motion replacement for Tailwind's `animate-spin` on Loader2. */
export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <motion.span
      className={`inline-flex shrink-0 ${className}`}
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, ease: 'linear', duration: 0.9 }}
      aria-hidden="true"
    >
      <Loader2 className={className} />
    </motion.span>
  );
}
