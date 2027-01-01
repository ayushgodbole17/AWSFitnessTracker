import { useEffect, useRef, useState } from "react";
import { formatDay, parseDay } from "../lib/format";

interface Point {
  date: string;
  value: number;
}

const HEIGHT = 170;
const PAD = { top: 14, right: 14, bottom: 26, left: 46 };

const niceTicks = (min: number, max: number) => {
  const span = max - min || Math.abs(max) || 1;
  const rough = span / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const ticks = [];
  for (let t = Math.floor(min / step) * step; t < max + step; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return ticks;
};

export const LineChart = ({
  title,
  points,
  color,
  format,
}: {
  title: string;
  points: Point[];
  color: string;
  format: (value: number) => string;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const values = points.map((p) => p.value);
  const times = points.map((p) => parseDay(p.date).getTime());
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const [lo, hi] = [ticks[0]!, ticks.at(-1)!];
  const [t0, t1] = [times[0]!, times.at(-1)!];
  const x = (t: number) => PAD.left + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo || 1)) * (HEIGHT - PAD.top - PAD.bottom);
  const shown = active === null ? null : points[Math.min(active, points.length - 1)]!;
  const shownX = active === null ? 0 : x(times[Math.min(active, points.length - 1)]!);

  const pick = (clientX: number) => {
    const at = clientX - box.current!.getBoundingClientRect().left;
    let nearest = 0;
    times.forEach((t, i) => {
      if (Math.abs(x(t) - at) < Math.abs(x(times[nearest]!) - at)) nearest = i;
    });
    setActive(nearest);
  };

  return (
    <figure>
      <figcaption className="mb-1 flex min-h-6 justify-between gap-3 text-sm">
        <span className="font-medium text-dust">{title}</span>
        {shown && (
          <span aria-live="polite">
            <strong>{format(shown.value)}</strong> <span className="text-dust">on {formatDay(shown.date)}</span>
          </span>
        )}
      </figcaption>
      <div
        ref={box}
        tabIndex={0}
        role="img"
        aria-label={`${title}, ${points.length} sessions, from ${format(values[0]!)} to ${format(values.at(-1)!)}. Use arrow keys to read each one.`}
        className="touch-pan-y rounded-lg"
        style={{ height: HEIGHT }}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setActive((a) => Math.max(0, Math.min(points.length - 1, (a ?? (step > 0 ? -1 : points.length)) + step)));
        }}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden className="block text-xs">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-raised" />
                <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-dust">
                  {Math.abs(t) >= 1000 ? `${Math.round(t / 100) / 10}k` : t}
                </text>
              </g>
            ))}
            <text x={PAD.left} y={HEIGHT - 6} className="fill-dust">{formatDay(points[0]!.date)}</text>
            {t1 !== t0 && (
              <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" className="fill-dust">
                {formatDay(points.at(-1)!.date)}
              </text>
            )}
            {shown && <line x1={shownX} x2={shownX} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="stroke-edge" />}
            <polyline
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              points={points.map((p, i) => `${x(times[i]!)},${y(p.value)}`).join(" ")}
            />
            <circle
              cx={shown ? shownX : x(t1)}
              cy={y((shown ?? points.at(-1)!).value)}
              r={5}
              fill={color}
              className="stroke-mat"
              strokeWidth={2}
            />
          </svg>
        )}
      </div>
    </figure>
  );
};
