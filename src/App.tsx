import { useState } from 'react';
import { Download } from 'lucide-react';
import { OverviewView } from './components/OverviewView.tsx';
import { InteractiveLabView } from './components/InteractiveLabView.tsx';
import { PhysicsCheckView } from './components/PhysicsCheckView.tsx';
import { PatchView } from './components/PatchView.tsx';
import { REPO_META } from './data/mobilityData.ts';

type TabKey = 'overview' | 'lab' | 'checks' | 'patch';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'lab', label: 'Interactive Lab' },
  { key: 'checks', label: 'Physics Check' },
  { key: 'patch', label: 'Git Patch' },
];

export default function App() {
  const [tab, setTab] = useState<TabKey>('overview');
  const [labScenarioId, setLabScenarioId] = useState<string>('landing-step-skip');

  const handleOpenLab = (scenarioId?: string) => {
    if (scenarioId) setLabScenarioId(scenarioId);
    setTab('lab');
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1120]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-sm sm:text-base text-slate-50 tracking-tight whitespace-nowrap">
              MCafk Fix Workbench
            </span>
          </div>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <a
            href={REPO_META.patchUrl}
            download={REPO_META.patchFile}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-400/60 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Download .patch</span>
          </a>
        </div>

        <nav
          aria-label="Mobile sections"
          className="md:hidden border-t border-slate-800/80 px-4 overflow-x-auto flex items-center gap-1 py-1.5"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-slate-800 text-slate-50' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8">
        {tab === 'overview' && (
          <OverviewView onOpenLab={handleOpenLab} onOpenPatch={() => setTab('patch')} />
        )}
        {tab === 'lab' && <InteractiveLabView initialScenarioId={labScenarioId} />}
        {tab === 'checks' && <PhysicsCheckView />}
        {tab === 'patch' && <PatchView />}
      </main>

      <footer className="border-t border-slate-800/80 py-5">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Target: {REPO_META.repoName} ({REPO_META.baseCommit}) · Mobility patch v{REPO_META.patchedVersion}
          </span>
          <a
            href={REPO_META.prevPatchUrl}
            download={REPO_META.prevPatchFile}
            className="text-slate-400 hover:text-sky-300 transition-colors"
          >
            Previous patch: {REPO_META.prevPatchFile}
          </a>
        </div>
      </footer>
    </div>
  );
}
