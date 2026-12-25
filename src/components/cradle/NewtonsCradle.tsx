import { useLayoutEffect, useRef } from 'react';
import cradle from './cradle.js';

const STRIKE_INTERVAL_MS = 2500;

export default function NewtonsCradle() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = ref.current!;
    const svg = stage.querySelector('svg')!;
    const root = document.documentElement;
    const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let figure: ReturnType<typeof cradle.mount>;
    let currentInterval: number | undefined;

    function syncMotion() {
      const reduced = systemMotion.matches || root.dataset.userMotion === 'reduced';
      const strikeInterval = reduced ? 0 : STRIKE_INTERVAL_MS;
      if (strikeInterval === currentInterval) return;
      currentInterval = strikeInterval;
      figure?.destroy();
      figure = cradle.mount({ stage, svg, strikeInterval }, cradle.range[1]);
    }

    syncMotion();
    const observer = new MutationObserver(syncMotion);
    observer.observe(root, { attributes: true, attributeFilter: ['data-user-motion'] });
    systemMotion.addEventListener('change', syncMotion);
    return () => {
      observer.disconnect();
      systemMotion.removeEventListener('change', syncMotion);
      figure.destroy();
    };
  }, []);

  return (
    <div className="workspace-cradle" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 400 320" />
    </div>
  );
}
