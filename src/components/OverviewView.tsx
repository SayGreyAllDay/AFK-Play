import { ArrowRight, Check, Download, FileCode2, ShieldAlert } from 'lucide-react';
import {
  LOCAL_VERIFY_COMMANDS,
  REPO_META,
  ROOT_CAUSES,
  VERIFIED_OK_CHECKS,
} from '../data/mobilityData.ts';

interface OverviewViewProps {
  onOpenLab: (scenarioId?: string) => void;
  onOpenPatch: () => void;
}

const SEVERITY_STYLE = {
  High: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
  Medium: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
  Diagnostics: 'text-sky-300 border-sky-500/30 bg-sky-500/10',
} as const;

export function OverviewView({ onOpenLab, onOpenPatch }: OverviewViewProps) {
  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] items-start border-b border-slate-800/80 pb-8">
        <div className="space-y-4">
          <p className="text-xs font-medium tracking-wide text-slate-400">
            {REPO_META.repoName} · commit {REPO_META.baseCommit} · v{REPO_META.baseVersion} → v{REPO_META.patchedVersion}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 leading-tight">
            Play-mode mobility, non-full block &amp; iron door fix (v{REPO_META.patchedVersion})
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Auditing <span className="font-mono text-slate-100">Bot.java</span>,{' '}
            <span className="font-mono text-slate-100">ModNav.java</span>,{' '}
            <span className="font-mono text-slate-100">GameHud.java</span>, and all 12 protocol shape tables resolved{' '}
            {ROOT_CAUSES.length} root causes behind getting stuck on bottom slabs, stairs, chests, and solid blocks, as well as Play-mode iron door lockouts.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenLab('landing-step-skip')}
              className="inline-flex items-center gap-2 rounded-md bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Interactive Lab
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={REPO_META.patchUrl}
              download={REPO_META.patchFile}
              className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 hover:border-slate-500 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-sky-400" />
              Download patch
            </a>
            <button
              type="button"
              onClick={onOpenPatch}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 text-slate-400" />
              Inspect diff
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">Patch summary</h2>
            <span className="text-xs font-mono text-emerald-300">git apply --check OK</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm tabular-nums">
            <div>
              <dt className="text-xs text-slate-400">Verified defects fixed</dt>
              <dd className="mt-0.5 text-lg font-semibold text-slate-50">{ROOT_CAUSES.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Java files patched</dt>
              <dd className="mt-0.5 text-lg font-semibold text-slate-50">{REPO_META.javaFilesPatched}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Diff footprint</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-200">{REPO_META.diffSummary}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Proto tables checked</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-200">764–775 (0 errors)</dd>
            </div>
          </dl>
          <div className="rounded-md border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 flex gap-2.5 text-xs text-amber-200/90 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              No JDK is available in this environment, so <span className="font-mono">javac</span>, Android APK builds,
              and live server checks run via GitHub Actions or your PC (<span className="font-mono">desktop/run.sh movement</span>).
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-100">Verified root causes fixed for v{REPO_META.patchedVersion}</h2>
          <span className="text-xs text-slate-400">
            Click any lab shortcut to simulate v{REPO_META.baseVersion} vs v{REPO_META.patchedVersion}
          </span>
        </div>

        <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900/50">
          {ROOT_CAUSES.map((item) => {
            const targetScenario =
              item.id === 'sweep-clamp'
                ? 'micro-penetration'
                : item.id === 'step-skip'
                  ? 'landing-step-skip'
                  : item.id === 'teleport-reset'
                    ? 'setback-reset'
                    : item.id === 'modnav-jump' || item.id === 'door-alignment'
                      ? 'stairs-lintel'
                      : item.id === 'shapes-diag'
                        ? 'shapes-missing'
                        : 'chest-row';

            return (
              <div key={item.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center rounded border px-2 py-0.5 font-medium ${SEVERITY_STYLE[item.severity]}`}>
                        {item.severity}
                      </span>
                      <span className="font-mono text-slate-400">
                        {item.file}:{item.lines} · {item.symbol}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-100">{item.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLab(targetScenario)}
                    className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Simulate →
                  </button>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">{item.problem}</p>
                <p className="text-sm text-slate-200 leading-relaxed max-w-4xl">
                  <span className="font-semibold text-emerald-300">Fix: </span>
                  {item.fix}
                </p>

                <div className="grid gap-3 md:grid-cols-2 pt-1">
                  <div className="rounded border border-rose-500/20 bg-slate-950/70 p-3 min-w-0">
                    <div className="text-[11px] font-medium text-rose-300 mb-1.5">Before (v{REPO_META.baseVersion})</div>
                    <pre className="font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
                      {item.beforeCode}
                    </pre>
                  </div>
                  <div className="rounded border border-emerald-500/20 bg-slate-950/70 p-3 min-w-0">
                    <div className="text-[11px] font-medium text-emerald-300 mb-1.5">Patched (v{REPO_META.patchedVersion})</div>
                    <pre className="font-mono text-[11px] leading-relaxed text-slate-200 whitespace-pre-wrap break-words">
                      {item.afterCode}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">Checked and ruled out</h2>
          <div className="divide-y divide-slate-800/80">
            {VERIFIED_OK_CHECKS.map((row) => (
              <div key={row.area} className="py-3 first:pt-1 last:pb-0 flex gap-3">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-medium text-slate-100">
                    {row.area}{' '}
                    <span className="font-mono text-xs text-slate-400 font-normal">· {row.location}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{row.result}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">Verify on your machine</h2>
          <div className="space-y-2.5">
            {LOCAL_VERIFY_COMMANDS.map((step) => (
              <div key={step.cmd} className="rounded border border-slate-800 bg-slate-950/70 px-3 py-2.5">
                <div className="text-xs text-slate-400 mb-1">{step.label}</div>
                <code className="font-mono text-xs text-sky-300">{step.cmd}</code>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
