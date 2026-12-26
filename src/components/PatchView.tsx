import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ShieldAlert } from 'lucide-react';
import { LOCAL_VERIFY_COMMANDS, REPO_META } from '../data/mobilityData.ts';

interface DiffFile {
  path: string;
  shortName: string;
  lines: string[];
  adds: number;
  dels: number;
}

function parsePatchFiles(raw: string): DiffFile[] {
  const chunks = raw.split(/(?=^diff --git )/m).filter((c) => c.trim().length > 0);
  return chunks.map((chunk) => {
    const lines = chunk.split('\n');
    const header = lines[0] ?? '';
    const match = header.match(/b\/(.+)$/);
    const path = match ? match[1] : header;
    const parts = path.split('/');
    let adds = 0;
    let dels = 0;
    for (const line of lines) {
      if (line.startsWith('+') && !line.startsWith('+++')) adds++;
      else if (line.startsWith('-') && !line.startsWith('---')) dels++;
    }
    return {
      path,
      shortName: parts[parts.length - 1] ?? path,
      lines,
      adds,
      dels,
    };
  });
}

export function PatchView() {
  const [patchText, setPatchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string>('all');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(REPO_META.patchUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setPatchText(text);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Failed to load patch file (${err instanceof Error ? err.message : 'network error'}).`);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const files = useMemo(() => parsePatchFiles(patchText), [patchText]);
  const visibleFiles = useMemo(
    () => (selectedFile === 'all' ? files : files.filter((f) => f.path === selectedFile)),
    [files, selectedFile],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(patchText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Git Patch (v{REPO_META.baseVersion} → v{REPO_META.patchedVersion})
          </h1>
          <p className="text-sm text-slate-400">
            Verified with <span className="font-mono text-slate-200">git apply --check</span> against{' '}
            <span className="font-mono text-slate-200">{REPO_META.repoName}</span> commit{' '}
            <span className="font-mono text-slate-200">{REPO_META.baseCommit}</span> · {REPO_META.diffSummary}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!patchText}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 hover:border-slate-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            {copied ? 'Copied' : 'Copy diff'}
          </button>
          <a
            href={REPO_META.patchUrl}
            download={REPO_META.patchFile}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download patch
          </a>
        </div>
      </div>

      <div className="rounded-md border border-amber-500/25 bg-amber-500/5 px-4 py-3 flex gap-2.5 text-xs text-amber-200/90 leading-relaxed">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>
          Patch syntax and application were verified against a fresh clone of commit{' '}
          <span className="font-mono">{REPO_META.baseCommit}</span>. Because no JDK is installed here, compile and test
          locally with <span className="font-mono">desktop/run.sh stuck</span> and{' '}
          <span className="font-mono">desktop/run.sh real walk</span> (or Android Gradle CI) before deploying.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {LOCAL_VERIFY_COMMANDS.map((item) => (
          <div key={item.cmd} className="rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-3 overflow-x-auto">
            <div className="text-[11px] text-slate-400 mb-1">{item.label}</div>
            <code className="font-mono text-xs text-sky-300 whitespace-nowrap">{item.cmd}</code>
          </div>
        ))}
      </div>

      {loading && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
          Loading {REPO_META.patchFile}...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedFile('all')}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                selectedFile === 'all'
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
              }`}
            >
              All files ({files.length})
            </button>
            {files.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedFile(f.path)}
                className={`rounded-md border px-3 py-1.5 text-xs font-mono cursor-pointer whitespace-nowrap ${
                  selectedFile === f.path
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                {f.shortName}{' '}
                <span className="text-emerald-400">+{f.adds}</span>{' '}
                <span className="text-rose-400">-{f.dels}</span>
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {visibleFiles.map((file) => (
              <div key={file.path} className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2 text-xs">
                  <span className="font-mono font-medium text-slate-200 truncate">{file.path}</span>
                  <span className="font-mono tabular-nums shrink-0 ml-3">
                    <span className="text-emerald-400">+{file.adds}</span>{' '}
                    <span className="text-rose-400">-{file.dels}</span>
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <pre className="py-2 font-mono text-[11px] leading-[1.6] tabular-nums">
                    {file.lines.map((line, i) => {
                      let cls = 'text-slate-300';
                      let bg = '';
                      if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff --git') || line.startsWith('index ')) {
                        cls = 'text-slate-500';
                      } else if (line.startsWith('@@')) {
                        cls = 'text-sky-300';
                        bg = 'bg-sky-500/10';
                      } else if (line.startsWith('+')) {
                        cls = 'text-emerald-200';
                        bg = 'bg-emerald-500/10';
                      } else if (line.startsWith('-')) {
                        cls = 'text-rose-200';
                        bg = 'bg-rose-500/10';
                      }
                      return (
                        <div key={i} className={`flex px-3 ${bg}`}>
                          <span className="w-9 shrink-0 select-none text-right pr-3 text-slate-600">{i + 1}</span>
                          <span className={`whitespace-pre ${cls}`}>{line || ' '}</span>
                        </div>
                      );
                    })}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
