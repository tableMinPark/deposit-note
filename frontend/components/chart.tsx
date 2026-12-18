'use client';
import { useEffect, useRef, useState } from 'react';

type P = [number, number];
interface Props { main: P[]; sub?: P[]; xmin?: number; xmax: number; ymax: number; xf: (v: number) => string; yf: (v: number) => string; marks?: [number, string][]; dot: P; label: string }
/** 낙찰가에 따른 금액 곡선. 폭에 맞춰 다시 그린다 */
export function Chart({ main, sub, xmin = 0, xmax, ymax, xf, yf, marks = [], dot, label }: Props) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(600);
  useEffect(() => { const el = box.current!, ro = new ResizeObserver(() => el.clientWidth && setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = W < 500 ? 240 : 320, L = 60, R = 14, T = 30, B = 30, top = ymax || 1, span = xmax - xmin || 1;
  const X = (v: number) => L + ((Math.min(xmax, Math.max(xmin, v)) - xmin) / span) * (W - L - R), Y = (v: number) => H - B - (Math.min(top, v) / top) * (H - T - B);
  const pts = (p: P[]) => p.map((q) => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ');
  // 세로선 이름이 겹치면 앞에 적힌 것을 남긴다
  const used: [number, number][] = [];
  const named = marks.map(([v, t]) => { const x = X(v), w = t.length * 6 + 4, c = Math.min(W - 4 - w, Math.max(4 + w, x)), show = used.every(([a, b]) => Math.abs(a - c) > b + w); if (show) used.push([c, w]); return { x, t, c, show }; });
  return (
    <div ref={box}>
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[0, 1 / 3, 2 / 3, 1].map((k) => <g key={k}><line x1={L} x2={W - R} y1={Y(top * k)} y2={Y(top * k)} stroke="#e3e9e6" /><text x={L - 8} y={Y(top * k) + 4} textAnchor="end">{yf(top * k)}</text></g>)}
        {named.map((m) => <g key={m.t}><line x1={m.x} x2={m.x} y1={T} y2={H - B} stroke="#b6c4bd" strokeDasharray="2 5" />{m.show && <text x={m.c} y={T - 12} textAnchor="middle">{m.t}</text>}</g>)}
        <polygon fill="#def2e9" opacity=".65" points={`${X(xmin)},${Y(0)} ${pts(main)} ${X(xmax)},${Y(0)}`} />
        {sub && <polyline fill="none" stroke="#7d9188" strokeWidth="2" strokeDasharray="5 4" points={pts(sub)} />}
        <polyline fill="none" stroke="#08775a" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" points={pts(main)} />
        <circle cx={X(dot[0])} cy={Y(dot[1])} r="9" fill="#ffd23f" stroke="#15201b" strokeWidth="3" />
        {[0, 0.5, 1].map((k) => <text key={k} x={X(xmin + span * k)} y={H - 6} textAnchor={k === 0 ? 'start' : k === 1 ? 'end' : 'middle'}>{xf(xmin + span * k)}</text>)}
      </svg>
    </div>
  );
}
