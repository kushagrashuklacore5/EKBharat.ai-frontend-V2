import { useEffect, useRef, useState } from "react";

/** Renders children at a fixed design size (w×h) and scales them to the container width. */
export default function FitStage({ w, h, max = 1, className = "", children, ...rest }) {
  const ref = useRef(null);
  const [s, setS] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setS(Math.min(max, e.contentRect.width / w)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, max]);
  return (
    <div ref={ref} className={`relative w-full ${className}`} style={{ height: h * s }} {...rest}>
      <div className="absolute left-1/2 top-0 origin-top" style={{ width: w, height: h, transform: `translateX(-50%) scale(${s})` }}>
        {children}
      </div>
    </div>
  );
}
