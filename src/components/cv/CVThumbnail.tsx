import { useEffect, useRef, useState } from 'react';
import type { CVDocument } from '../../types/cv';
import { CVRenderer } from './CVTemplates';

interface CVThumbnailProps {
  cv: CVDocument;
}

const A4_WIDTH_PX = 794; // 210mm at 96dpi

export function CVThumbnail({ cv }: CVThumbnailProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.42);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / A4_WIDTH_PX);
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden bg-white relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0"
        style={{
          width: `${A4_WIDTH_PX}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <CVRenderer cv={cv} />
      </div>
    </div>
  );
}
