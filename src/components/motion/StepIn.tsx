import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { stepIn } from './animations.js';

const stepMotion = {
  variants: stepIn,
  initial: 'initial' as const,
  animate: 'animate' as const,
  exit: 'exit' as const,
};

/** Drop-in replacement for the old `.auth-step-in` wizard-step animation. */
export function StepIn({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div {...stepMotion} className={className}>
      {children}
    </motion.div>
  );
}

/** Same animation for wizard steps that are forms. */
export function StepInForm({
  children,
  className,
  ...props
}: Omit<HTMLMotionProps<'form'>, 'children'> & { children: ReactNode }) {
  return (
    <motion.form {...stepMotion} className={className} {...props}>
      {children}
    </motion.form>
  );
}
