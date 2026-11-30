import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
interface Props {
  periodKey: string;
  direction: number;
  children: ReactNode;
}
/** Incoming grid only: do not retain an old range or wait for data/exit animations. */
export function CalendarTransition({ periodKey, direction, children }: Props) {
  const reducedMotion = useReducedMotion();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (
    <div className="agenda-transition-stage">
      <motion.div
        key={periodKey}
        className="agenda-transition"
        initial={
          mounted.current && !reducedMotion
            ? { opacity: 0.72, x: direction * 12, rotateY: direction * -6 }
            : false
        }
        animate={{ opacity: 1, x: 0, rotateY: 0 }}
        transition={{
          duration: reducedMotion ? 0 : 0.18,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{
          transformOrigin: direction < 0 ? 'left center' : 'right center',
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
