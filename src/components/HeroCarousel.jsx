import { useEffect, useState } from 'react';

export default function HeroCarousel({ images, intervalMs = 6000 }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (images.length <= 1 || reducedMotion) return undefined;
    let shown = 0;
    const id = setInterval(() => {
      shown += 1;
      setIndex(shown % images.length);
      if (shown === images.length) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [images.length, intervalMs]);

  return (
    <div className="hero-carousel" aria-hidden="true">
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`hero-carousel-slide${i === index ? ' active' : ''}`}
        />
      ))}
      <div className="hero-carousel-overlay" />
    </div>
  );
}
