import { useMemo, useState } from 'react';
import { getAllScenarios, type ScenarioResult } from '../utils/physicsSim.ts';

type FilterGroup = 'all' | 'mobility' | 'water-door';

function ScenarioChart({ scenario }: { scenario: ScenarioResult }) {
  const width = 460;
  const height = 160;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allYs = [
    ...scenario.broken.map((p) => p.y),
    ...scenario.patched.map((p) => p.y),
    ...(scenario.targetLine !== undefined ? [scenario.targetLine] : []),
  ];
  const minRaw = Math.min(...allYs);
  const maxRaw = Math.max(...allYs);
  const spread = maxRaw - minRaw || 1;
  const minY = minRaw - spread * 0.14;
  const maxY = maxRaw + spread * 0.14;
  const maxTick = Math.max(scenario.broken.length - 1, scenario.patched.length - 1, 1);

  const sx = (t: number) => padL + (t / maxTick) * plotW;
  const sy = (v: number) => padT + ((maxY - v) / (maxY - minY)) * plotH;

  const brokenPts = scenario.broken.map((p, i) => `${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const patchedPts = scenario.patched.map((p, i) => `${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto block"
      role="img"
      aria-label={`Comparison chart for ${scenario.title}`}
    >
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="#0b1120" rx="3" />
      <line x1={padL} y1={sy(minRaw)} x2={padL + plotW} y2={sy(minRaw)} stroke="#1e293b" strokeWidth="1" />
      <line x1={padL} y1={sy(maxRaw)} x2={padL + plotW} y2={sy(maxRaw)} stroke="#1e293b" strokeWidth="1" />
      {scenario.targetLine !== undefined && (
        <>
          <line
            x1={padL}
            y1={sy(scenario.targetLine)}
            x2={padL + plotW}
            y2={sy(scenario.targetLine)}
            stroke="#10b981"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text
            x={padL + plotW - 4}
            y={Math.max(padT + 10, sy(scenario.targetLine) - 4)}
            textAnchor="end"
            fill="#34d399"
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
          >
            {scenario.targetLabel}
          </text>
        </>
      )}
      <text x={padL - 6} y={sy(maxRaw) + 3} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
        {maxRaw.toFixed(1)}
      </text>
      <text x={padL - 6} y={sy(minRaw) + 3} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
        {minRaw.toFixed(1)}
      </text>
      <text x={padL} y={height - 8} fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
        tick 0
      </text>
      <text x={padL + plotW} y={height - 8} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
        tick {maxTick}
      </text>
      <polyline points={brokenPts} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 3" />
      <polyline points={patchedPts} fill="none" stroke="#38bdf8" strokeWidth="2.2" />
    </svg>
  );
}

export function PhysicsCheckView() {
  const [filter, setFilter] = useState<FilterGroup>('all');
  const scenarios = useMemo(() => getAllScenarios(), []);

  const visible = useMemo(
    () => (filter === 'all' ? scenarios : scenarios.filter((s) => s.group === filter)),
    [scenarios, filter],
  );

  const v725PassCount = visible.filter((s) => s.brokenPassed).length;
  const v726PassCount = visible.filter((s) => s.patchedPassed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Physics Check</h1>
          <p className="text-sm text-slate-400">
            Deterministic comparison of v7.25 (dashed crimson) against v7.26 (solid sky) across mobility fixes and
            earlier water/door checks.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-700 bg-slate-900 p-0.5 text-xs">
          {(
            [
              ['all', 'All'],
              ['mobility', 'Mobility'],
              ['water-door', 'Water & Door'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer transition-colors ${
                filter === key ? 'bg-slate-700 text-slate-50' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2.5 px-4 font-medium">Scenario</th>
              <th className="py-2.5 px-3 font-medium">Group</th>
              <th className="py-2.5 px-3 font-medium text-right">v7.25 ({v725PassCount}/{visible.length})</th>
              <th className="py-2.5 px-4 font-medium text-right">v7.26 ({v726PassCount}/{visible.length})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {visible.map((s) => (
              <tr key={s.id} className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-100">{s.title}</td>
                <td className="py-2.5 px-3 text-slate-400">{s.group === 'mobility' ? 'Mobility' : 'Water & Door'}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  <span className={s.brokenPassed ? 'text-emerald-300' : 'text-rose-300'}>
                    {s.brokenPassed ? 'PASS' : 'FAIL'}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                  <span className={s.patchedPassed ? 'text-emerald-300' : 'text-rose-300'}>
                    {s.patchedPassed ? 'PASS' : 'FAIL'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {visible.map((scenario) => (
          <article key={scenario.id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">{scenario.title}</h2>
                <p className="text-xs text-slate-400">{scenario.axisLabel}</p>
              </div>
              <span className="font-mono text-[11px] text-emerald-300 shrink-0 tabular-nums">
                v7.26 {scenario.patchedPassed ? 'PASS' : 'FAIL'}
              </span>
            </div>

            <ScenarioChart scenario={scenario} />

            <div className="space-y-1 text-xs leading-relaxed border-t border-slate-800/80 pt-2.5">
              <div className="text-rose-300/90">
                <span className="font-mono font-semibold">v7.25:</span> {scenario.brokenOutcome}
              </div>
              <div className="text-sky-200">
                <span className="font-mono font-semibold">v7.26:</span> {scenario.patchedOutcome}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
