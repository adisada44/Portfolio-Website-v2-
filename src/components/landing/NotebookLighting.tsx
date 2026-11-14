import { useEffect, useRef } from 'react';
import type { NotebookEnvironment } from './environment';

// A still, low-resolution illumination field, not a 3D engine or an animation loop.
// Geometry is measured in page widths. Both scenes are cached, still light fields.
const lighting = {
  resolution: 440,
  maxHeight: 1200,
  resizeDelay: 120,
  gamma: 2.2,
  sun: { slope: .28, slatPitch: .19, slatWidth: .046, softness: .012 },
  lamp: {
    x: .28, y: .22, height: .85,
    warm: [.62, .47, .29],
    readingBounce: [.31, .25, .18],
    room: [.035, .05, .075],
    moon: [.025, .045, .075],
    foldOcclusion: .22,
  },
};
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function paint(canvas: HTMLCanvasElement, width: number, height: number, environment: NotebookEnvironment) {
  const scale = Math.min(1, lighting.resolution / width, lighting.maxHeight / height);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) return;
  const frame = context.createImageData(canvas.width, canvas.height);
  const spread = width >= 1100 ? 2 : width >= 600 ? width / (width - 48) : 1;
  // Long mobile documents retain a readable illumination footprint down the page.
  const worldHeight = Math.min(height / (width / spread), 2.2);
  for (let py = 0; py < canvas.height; py++) {
    const y = py / canvas.height * worldHeight;
    for (let px = 0; px < canvas.width; px++) {
      const x = px / canvas.width * spread;
      const gutter = Math.exp(-Math.pow((x - 1) / .07, 2));
      const pageX = x <= 1 ? x : x - 1;
      // A shallow convex page and a recessed gutter bend the projected blind edges.
      const z = .026 * Math.sin(pageX * Math.PI) - .034 * gutter;
      const normalSlope = .026 * Math.PI * Math.cos(pageX * Math.PI);
      const projectedY = y + x * lighting.sun.slope - z * 1.2;
      const pitch = lighting.sun.slatPitch;
      const period = ((projectedY + .08) % pitch + pitch) % pitch;
      const distanceToSlat = Math.min(period, pitch - period);
      // Penumbra grows with receiver distance: a finite light source, not hard stripes.
      const penumbra = lighting.sun.softness + .015 * x + .009 * y;
      const open = smooth(lighting.sun.slatWidth - penumbra, lighting.sun.slatWidth + penumbra, distanceToSlat);
      // The sunlight exists inside a projected window aperture, with a soft outer edge.
      const windowU = x - .24 * y;
      const aperture = smooth(-.55, -.1, windowU) * (1 - smooth(1.25, 1.9, windowU))
        * (1 - smooth(1.7, 2.6, projectedY));
      const cosine = clamp(.94 - normalSlope * .7);
      const direct = open * aperture * cosine;
      const ambient = .76;
      const bounce = .025 * Math.exp(-Math.pow((x - .45) / .65, 2));
      let r = ambient + bounce + direct * .21;
      let g = ambient + bounce + direct * .17;
      let b = ambient + direct * .09;
      let foldShade = 1 - gutter * .085;
      if (environment === 'evening') {
        const lamp = lighting.lamp;
        // A broad shaded lamp off the upper-left edge: distance + incidence
        // falloff over curved paper, with a soft cutoff beyond the written page.
        // Compress long mobile pages in lighting space to keep the footer legible.
        const dy = y / worldHeight - lamp.y;
        const dx = x - lamp.x;
        const h = lamp.height - z;
        const distanceSquared = dx * dx + dy * dy + h * h;
        const incidence = clamp((h - normalSlope * dx) / Math.sqrt(distanceSquared));
        const shade = 1 - .94 * smooth(.82, 1.55, x);
        const pool = clamp(lamp.height * lamp.height / distanceSquared * incidence) * shade;
        const paperBounce = 1 - smooth(.88, 1.22, x);
        const moon = Math.exp(-Math.pow((x - 1.8) / .7, 2) - Math.pow(y / worldHeight / .85, 2));
        [r, g, b] = lamp.room.map((room, channel) =>
          room + lamp.readingBounce[channel] * paperBounce
            + lamp.warm[channel] * pool + lamp.moon[channel] * moon);
        foldShade = 1 - gutter * lamp.foldOcclusion;
      }
      const i = (py * canvas.width + px) * 4;
      // Encode linear light for a multiply layer; ink and paper share the same illumination.
      frame.data[i] = Math.round(255 * Math.pow(clamp(r * foldShade), 1 / lighting.gamma));
      frame.data[i + 1] = Math.round(255 * Math.pow(clamp(g * foldShade), 1 / lighting.gamma));
      frame.data[i + 2] = Math.round(255 * Math.pow(clamp(b * foldShade), 1 / lighting.gamma));
      frame.data[i + 3] = 255;
    }
  }
  context.putImageData(frame, 0, 0);
}

export default function NotebookLighting({ environment }: { environment: NotebookEnvironment }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    const book = element?.parentElement;
    if (!element || !book) return;
    let timer: ReturnType<typeof setTimeout>;
    let previousSize = '';
    const render = () => {
      const { width, height } = book.getBoundingClientRect();
      const size = `${Math.round(width)}:${Math.round(height)}`;
      if (size === previousSize) return;
      previousSize = size;
      const canvas = element.querySelector('canvas');
      if (canvas) paint(canvas, width, height, environment);
    };
    render();
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(render, lighting.resizeDelay);
    });
    observer.observe(book);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, [environment]);
  return <div className="notebook-illumination" ref={root} aria-hidden="true">
    <canvas className={`notebook-light notebook-light-${environment}`} />
  </div>;
}
