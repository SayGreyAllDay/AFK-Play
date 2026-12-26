import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import {
  LAB_SCENARIOS,
  PLAYER_HALF_W,
  blockBoxes,
  getLabScenario,
  runScenario,
  type EngineVersion,
  type LabScenarioSpec,
  type TickRecord,
} from '../utils/mobilityPhysics.ts';

interface InteractiveLabViewProps {
  initialScenarioId?: string;
}

export function InteractiveLabView({ initialScenarioId }: InteractiveLabViewProps) {
  const [scenarioId, setScenarioId] = useState(initialScenarioId ?? LAB_SCENARIOS[0].id);
  const [version, setVersion] = useState<EngineVersion>('v726');
  const [sneak, setSneak] = useState(false);
  const [sprint, setSprint] = useState(false);
  const [jump, setJump] = useState(false);
  const [shapesKnown, setShapesKnown] = useState(true);
  const [setbackAtTick, setSetbackAtTick] = useState<number | null>(null);
  const [tickIndex, setTickIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const spec: LabScenarioSpec = getLabScenario(scenarioId);

  useEffect(() => {
    if (initialScenarioId) {
      setScenarioId(initialScenarioId);
    }
  }, [initialScenarioId]);

  useEffect(() => {
    setSneak(spec.defaultSneak ?? false);
    setSprint(spec.defaultSprint ?? false);
    setJump(spec.defaultJump ?? false);
    setShapesKnown(spec.defaultShapesKnown ?? true);
    setSetbackAtTick(spec.setbackAtTick ?? null);
    setTickIndex(0);
    setPlaying(false);
  }, [spec]);

  const records = useMemo(
    () =>
      runScenario(spec, version, {
        sneak,
        sprint,
        jump,
        shapesKnown,
        triggerSetbackAt: setbackAtTick,
      }),
    [spec, version, sneak, sprint, jump, shapesKnown, setbackAtTick],
  );

  const otherVersion: EngineVersion = version === 'v726' ? 'v725' : 'v726';
  const compareRecords = useMemo(
    () =>
      runScenario(spec, otherVersion, {
        sneak,
        sprint,
        jump,
        shapesKnown,
        triggerSetbackAt: setbackAtTick,
      }),
    [spec, otherVersion, sneak, sprint, jump, shapesKnown, setbackAtTick],
  );

  useEffect(() => {
    if (!playing) return;
    if (tickIndex >= records.length - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setTickIndex((prev) => Math.min(prev + 1, records.length - 1));
    }, 110);
    return () => window.clearTimeout(id);
  }, [playing, tickIndex, records.length]);

  const current: TickRecord = records[Math.min(tickIndex, records.length - 1)];
  const passed = spec.passCheck(records, spec);
  const otherPassed = spec.passCheck(compareRecords, spec);

  // SVG viewport mapping (blocks -> px)
  const svgW = 760;
  const svgH = 340;
  const padL = 48;
  const padR = 24;
  const padT = 28;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const spanX = spec.viewMaxX - spec.viewMinX;
  const spanY = spec.viewMaxY - spec.viewMinY;
  const toSvgX = (wx: number) => padL + ((wx - spec.viewMinX) / spanX) * plotW;
  const toSvgY = (wy: number) => padT + ((spec.viewMaxY - wy) / spanY) * plotH;

  const gridXs: number[] = [];
  for (let x = Math.ceil(spec.viewMinX); x <= Math.floor(spec.viewMaxX); x++) gridXs.push(x);
  const gridYs: number[] = [];
  for (let y = Math.ceil(spec.viewMinY); y <= Math.floor(spec.viewMaxY); y++) gridYs.push(y);

  const trailPoints = records
    .slice(0, tickIndex + 1)
    .map((r) => `${toSvgX(r.x).toFixed(1)},${toSvgY(r.y + 0.1).toFixed(1)}`)
    .join(' ');

  const compareTrail = compareRecords
    .map((r) => `${toSvgX(r.x).toFixed(1)},${toSvgY(r.y + 0.1).toFixed(1)}`)
    .join(' ');

  const playerLeft = toSvgX(current.x - PLAYER_HALF_W);
  const playerRight = toSvgX(current.x + PLAYER_HALF_W);
  const playerTop = toSvgY(current.y + current.hNow);
  const playerBottom = toSvgY(current.y);

  const blockColor = (kind: string) => {
    if (!shapesKnown && kind !== 'solid' && kind !== 'carpet') {
      return { fill: '#4c1d2e', stroke: '#fb7185' };
    }
    switch (kind) {
      case 'slab_bottom':
        return { fill: '#334155', stroke: '#94a3b8' };
      case 'stairs_east':
        return { fill: '#3f3f46', stroke: '#a1a1aa' };
      case 'chest':
        return { fill: '#78350f', stroke: '#f59e0b' };
      case 'carpet':
        return { fill: '#1e3a5f', stroke: '#38bdf8' };
      default:
        return { fill: '#1e293b', stroke: '#475569' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Interactive Mobility Lab</h1>
          <p className="text-sm text-slate-400 max-w-2xl">{spec.summary}</p>
        </div>

        <div className="inline-flex rounded-md border border-slate-700 bg-slate-900 p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setVersion('v725')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              version === 'v725'
                ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            v7.25 (Current)
          </button>
          <button
            type="button"
            onClick={() => setVersion('v726')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              version === 'v726'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            v7.26 (Patched)
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {LAB_SCENARIOS.map((s) => {
          const active = s.id === scenarioId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setScenarioId(s.id)}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600 hover:text-slate-100'
              }`}
            >
              {s.shortTitle}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] items-start">
        <div className="rounded-lg border border-slate-800 bg-slate-950/90 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5 text-xs">
            <span className="font-medium text-slate-200">{spec.title}</span>
            <span className="font-mono text-slate-400 tabular-nums">
              {version}: {passed ? 'PASS' : 'FAIL'} · {otherVersion}: {otherPassed ? 'PASS' : 'FAIL'}
            </span>
          </div>

          <div className="p-3 sm:p-4">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`Side-view physics simulation for ${spec.title}`}
            >
              <rect x={padL} y={padT} width={plotW} height={plotH} fill="#0b1120" rx="4" />

              {gridXs.map((gx) => (
                <g key={`gx-${gx}`}>
                  <line
                    x1={toSvgX(gx)}
                    y1={padT}
                    x2={toSvgX(gx)}
                    y2={padT + plotH}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                  <text
                    x={toSvgX(gx)}
                    y={padT + plotH + 18}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {spec.originX !== 0 && gx === Math.ceil(spec.viewMinX)
                      ? gx.toLocaleString()
                      : gx - spec.originX}
                  </text>
                </g>
              ))}

              {gridYs.map((gy) => (
                <g key={`gy-${gy}`}>
                  <line
                    x1={padL}
                    y1={toSvgY(gy)}
                    x2={padL + plotW}
                    y2={toSvgY(gy)}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={toSvgY(gy) + 3.5}
                    textAnchor="end"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {gy}
                  </text>
                </g>
              ))}

              {/* Goal line */}
              <line
                x1={toSvgX(spec.goalX)}
                y1={padT}
                x2={toSvgX(spec.goalX)}
                y2={padT + plotH}
                stroke="#10b981"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text
                x={toSvgX(spec.goalX) + 4}
                y={padT + 14}
                fill="#34d399"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                goal
              </text>

              {/* Blocks */}
              {spec.blocks
                .filter((b) => b.x >= spec.viewMinX - 1 && b.x <= spec.viewMaxX + 1)
                .map((block) => {
                  const boxes = blockBoxes(block.kind, shapesKnown);
                  const style = blockColor(block.kind);
                  return (
                    <g key={`${block.x},${block.y}`}>
                      {boxes.map((bb, i) => {
                        const x1 = Math.max(padL, toSvgX(block.x + bb[0]));
                        const x2 = Math.min(padL + plotW, toSvgX(block.x + bb[3]));
                        const y1 = Math.max(padT, toSvgY(block.y + bb[4]));
                        const y2 = Math.min(padT + plotH, toSvgY(block.y + bb[1]));
                        if (x2 <= x1 || y2 <= y1) return null;
                        return (
                          <rect
                            key={i}
                            x={x1}
                            y={y1}
                            width={x2 - x1}
                            height={y2 - y1}
                            fill={style.fill}
                            stroke={style.stroke}
                            strokeWidth="1"
                          />
                        );
                      })}
                    </g>
                  );
                })}

              {/* Comparison ghost trajectory */}
              <polyline
                points={compareTrail}
                fill="none"
                stroke={otherVersion === 'v725' ? '#f43f5e' : '#38bdf8'}
                strokeWidth="1.5"
                strokeDasharray="3 4"
                opacity="0.55"
              />

              {/* Active trajectory */}
              <polyline
                points={trailPoints}
                fill="none"
                stroke={version === 'v725' ? '#f43f5e' : '#38bdf8'}
                strokeWidth="2.5"
              />

              {/* Player AABB */}
              <rect
                x={playerLeft}
                y={playerTop}
                width={Math.max(2, playerRight - playerLeft)}
                height={Math.max(2, playerBottom - playerTop)}
                fill={current.reversedClamp ? 'rgba(244,63,94,0.35)' : version === 'v725' ? 'rgba(244,63,94,0.22)' : 'rgba(56,189,248,0.24)'}
                stroke={current.reversedClamp ? '#fb7185' : version === 'v725' ? '#fb7185' : '#38bdf8'}
                strokeWidth="2"
              />
              {/* Feet dot */}
              <circle
                cx={toSvgX(current.x)}
                cy={toSvgY(current.y)}
                r="3"
                fill={current.onGround ? '#34d399' : '#f59e0b'}
              />

              {/* Legend */}
              <g transform={`translate(${padL + 10}, ${padT + 14})`}>
                <text fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  solid: {version} · dashed: {otherVersion}
                  {!shapesKnown ? ' · FALLBACK FULL CUBES' : ''}
                </text>
              </g>
            </svg>
          </div>

          <div className="border-t border-slate-800/80 px-4 py-3 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (tickIndex >= records.length - 1) setTickIndex(0);
                  setPlaying((p) => !p);
                }}
                aria-label={playing ? 'Pause simulation' : 'Play simulation'}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-slate-500 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setTickIndex((prev) => Math.min(prev + 1, records.length - 1));
                }}
                aria-label="Step one tick"
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Step
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setTickIndex(0);
                }}
                aria-label="Reset simulation"
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 min-w-[160px] flex items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={records.length - 1}
                value={tickIndex}
                onChange={(e) => {
                  setPlaying(false);
                  setTickIndex(Number(e.target.value));
                }}
                aria-label="Simulation tick scrubber"
                className="w-full accent-sky-400 cursor-pointer"
              />
              <span className="font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                t={current.tick}/{records.length}
              </span>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tick State</h2>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs font-mono tabular-nums">
              <div>
                <dt className="text-slate-500">x</dt>
                <dd className="text-slate-100">{current.x.toFixed(4)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">y</dt>
                <dd className="text-slate-100">{current.y.toFixed(4)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">vy</dt>
                <dd className="text-slate-100">{current.vy.toFixed(4)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">fallDist</dt>
                <dd className={current.fallDistance > 0 ? 'text-amber-300' : 'text-slate-100'}>
                  {current.fallDistance.toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">onGround</dt>
                <dd className={current.onGround ? 'text-emerald-300' : 'text-slate-300'}>
                  {String(current.onGround)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">hCollide</dt>
                <dd className={current.hCollide ? 'text-rose-300' : 'text-slate-300'}>
                  {String(current.hCollide)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">sprint</dt>
                <dd className="text-slate-100">{String(current.sprinting)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">stepUsed</dt>
                <dd className="text-sky-300">
                  {current.stepUsed !== null ? `+${current.stepUsed.toFixed(3)}` : 'none'}
                </dd>
              </div>
            </dl>
            <div className="border-t border-slate-800 pt-2.5 text-xs text-slate-300">
              Event: <span className="font-medium text-slate-100">{current.note}</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Controls</h2>
            <div className="space-y-2 text-xs text-slate-200">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Shapes loaded</span>
                <input
                  type="checkbox"
                  checked={shapesKnown}
                  onChange={(e) => {
                    setShapesKnown(e.target.checked);
                    setTickIndex(0);
                  }}
                  className="accent-sky-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Sneak (crouch 1.5h)</span>
                <input
                  type="checkbox"
                  checked={sneak}
                  onChange={(e) => {
                    setSneak(e.target.checked);
                    setTickIndex(0);
                  }}
                  className="accent-sky-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Sprint</span>
                <input
                  type="checkbox"
                  checked={sprint}
                  onChange={(e) => {
                    setSprint(e.target.checked);
                    setTickIndex(0);
                  }}
                  className="accent-sky-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Hold jump</span>
                <input
                  type="checkbox"
                  checked={jump}
                  onChange={(e) => {
                    setJump(e.target.checked);
                    setTickIndex(0);
                  }}
                  className="accent-sky-400"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                setSetbackAtTick((prev) => (prev === null ? 5 : null));
                setTickIndex(0);
              }}
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-200 transition-colors cursor-pointer"
            >
              {setbackAtTick !== null ? 'Clear setback trigger' : 'Trigger setback at tick 5'}
            </button>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 space-y-2 text-xs leading-relaxed">
            <div className={version === 'v725' ? 'text-rose-300 font-semibold' : 'text-emerald-300 font-semibold'}>
              {version === 'v725' ? 'Why v7.25 struggles' : 'What v7.26 changes'}
            </div>
            <p className="text-slate-300">{version === 'v725' ? spec.bugHighlight : spec.fixHighlight}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
