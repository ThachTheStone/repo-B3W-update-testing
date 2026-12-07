import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

export default function BookingServiceReveal({ service, children }) {
  const content = useRef(null);
  const [height, setHeight] = useState(0);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height);
    });
    observer.observe(content.current);
      return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!service) return;
    // Wait for the expanding panel to provide enough scrollable space.
    const timer = window.setTimeout(() => {
      content.current?.firstElementChild?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        block: "start",
      });
    }, reduceMotion ? 0 : 460);
    return () => window.clearTimeout(timer);
  }, [service, reduceMotion]);

  return (
    <motion.div
      id="booking-service-details"
      className="booking-service-reveal"
      initial={false}
      animate={{ height: reduceMotion ? "auto" : height }}
      transition={{ duration: reduceMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
    >
      <div ref={content}>
        {service && (
          <motion.div
            key={service}
            className="booking-service-details"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
