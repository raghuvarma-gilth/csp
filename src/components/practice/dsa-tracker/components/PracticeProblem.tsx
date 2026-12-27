import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { callFunction } from '@/lib/api';
import { problemsMap } from '../data/problemsMap';

interface PracticeProblemProps {
  problemId: string;
  onClose: () => void;
  onSelectProblem?: (id: string) => void;
}

interface LanguageOption {
  id: 'cpp' | 'c' | 'python' | 'java';
  label: string;
  monacoLang: string;
  compiler: string;
}

const LANGUAGES: LanguageOption[] = [
  { id: 'python', label: 'Python 3', monacoLang: 'python', compiler: 'cpython-3.12.7' },
  { id: 'cpp', label: 'C++ (GCC)', monacoLang: 'cpp', compiler: 'gcc-head' },
  { id: 'c', label: 'C (GCC)', monacoLang: 'c', compiler: 'gcc-head-c' },
  { id: 'java', label: 'Java', monacoLang: 'java', compiler: 'openjdk-head' },
];

interface WandboxResponse {
  program_output?: string;
  program_error?: string;
  compiler_error?: string;
  status?: string;
}

interface CaseOutcome {
  label: string;
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  error?: string;
}

export default function PracticeProblem({ problemId, onClose, onSelectProblem }: PracticeProblemProps) {
  const { user } = useAuth();
  const userId = user?.id;
  const problem = problemsMap[problemId] || problemsMap['two-sum'];
  const codeKey = (lang: string) => (userId ? `dsa-war-code-${userId}-${problem.id}-${lang}` : null);
  const [langId, setLangId] = useState<'cpp' | 'c' | 'python' | 'java'>('python');
  const [code, setCode] = useState<string>(() => {
    const k = userId ? `dsa-war-code-${userId}-${problem.id}-python` : null;
    const saved = k ? localStorage.getItem(k) : null;
    return saved || problem.starters.python || '';
  });
  const [customInput, setCustomInput] = useState<string>(problem.staticTestCases[0]?.input || '');
  const [customOutput, setCustomOutput] = useState<string>('');
  const [results, setResults] = useState<CaseOutcome[]>([]);
  const [running, setRunning] = useState(false);
  const [activeOutputTab, setActiveOutputTab] = useState<'tests' | 'custom'>('tests');
  const [runError, setRunError] = useState<string>('');

  const currentLang = LANGUAGES.find((l) => l.id === langId) || LANGUAGES[0];

  useEffect(() => {
    const k = userId ? `dsa-war-code-${userId}-${problem.id}-${langId}` : null;
    const saved = k ? localStorage.getItem(k) : null;
    setCode(saved || problem.starters[langId] || '');
    setCustomInput(problem.staticTestCases[0]?.input || '');
    setCustomOutput('');
    setResults([]);
    setRunError('');
  }, [langId, problem, userId]);

  const handleCodeChange = (val: string | undefined) => {
    const next = val ?? '';
    setCode(next);
    const k = codeKey(langId);
    if (k) localStorage.setItem(k, next);
  };

  const resetCode = () => {
    const starter = problem.starters[langId] || '';
    setCode(starter);
    const k = codeKey(langId);
    if (k) localStorage.removeItem(k);
    setResults([]);
    setRunError('');
  };

  const executeSnippet = async (stdin: string): Promise<WandboxResponse> => {
    return callFunction<WandboxResponse>('execute', {
      compiler: currentLang.compiler,
      code,
      stdin,
    });
  };

  const handleRunTests = async () => {
    setRunning(true);
    setActiveOutputTab('tests');
    setRunError('');
    setResults([]);

    try {
      const random1 = problem.generateRandomInput();
      const random2 = problem.generateRandomInput();
      const allCases = [
        ...problem.staticTestCases,
        { input: random1, expected: problem.solve(random1), label: 'Random Test 1' },
        { input: random2, expected: problem.solve(random2), label: 'Random Test 2' },
      ];

      const outcomes: CaseOutcome[] = [];
      for (const tc of allCases) {
        const res = await executeSnippet(tc.input);
        const compilerErr = (res.compiler_error || '').trim();
        const runtimeErr = (res.program_error || '').trim();
        const stdout = (res.program_output || '').trim();
        const err = compilerErr || runtimeErr;
        const passed = !err && stdout === tc.expected.trim();

        outcomes.push({
          label: tc.label,
          input: tc.input,
          expected: tc.expected.trim(),
          actual: stdout,
          passed,
          error: err || undefined,
        });

        if (compilerErr) {
          break;
        }
      }
      setResults(outcomes);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleRunCustom = async () => {
    setRunning(true);
    setActiveOutputTab('custom');
    setRunError('');
    setCustomOutput('');
    try {
      const res = await executeSnippet(customInput);
      const text = [res.compiler_error, res.program_error, res.program_output]
        .filter((s) => s && s.trim().length > 0)
        .join('\n')
        .trim();
      setCustomOutput(text || '(no output)');
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const passedCount = results.filter((r) => r.passed).length;

  return (
    <div
      className="dsa-tracker-root"
      style={{
        border: '1px solid var(--glass-border)',
        borderRadius: '20px',
        background: 'var(--bg-secondary)',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3"
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--glass-border)',
          background: 'var(--bg-card)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="filter-btn flex items-center gap-1.5"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
          >
            <ArrowLeft size={14} />
            Back to Tracker
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <Code2 size={18} color="#8b5cf6" />
            {onSelectProblem ? (
              <select
                value={problem.id}
                onChange={(e) => onSelectProblem(e.target.value)}
                className="filter-btn font-bold"
                style={{ padding: '6px 10px', fontSize: '13.5px', color: 'var(--text-primary)' }}
                aria-label="Select Practice Arena problem"
              >
                {Object.values(problemsMap).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            ) : (
              <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                {problem.title}
              </h2>
            )}
            <span
              className={
                problem.difficulty.toLowerCase() === 'hard'
                  ? 'badge-hard'
                  : problem.difficulty.toLowerCase() === 'medium'
                    ? 'badge-medium'
                    : 'badge-easy'
              }
            >
              {problem.difficulty}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={langId}
            onChange={(e) => setLangId(e.target.value as 'cpp' | 'c' | 'python' | 'java')}
            className="filter-btn"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            aria-label="Programming language"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetCode}
            className="filter-btn flex items-center gap-1.5"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            disabled={running}
          >
            <RotateCcw size={13} />
            Reset
          </button>

          <button
            type="button"
            onClick={handleRunCustom}
            className="filter-btn flex items-center gap-1.5"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            disabled={running}
          >
            <Terminal size={13} />
            Run Custom
          </button>

          <button
            type="button"
            onClick={handleRunTests}
            disabled={running}
            className="btn-complete"
            style={{ padding: '7px 14px', fontSize: '12.5px' }}
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
            {running ? 'Running...' : 'Run All Tests'}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Problem Statement */}
        <div
          className="lg:col-span-5 space-y-5 overflow-y-auto"
          style={{
            padding: '22px',
            maxHeight: '720px',
            borderRight: '1px solid var(--glass-border)',
          }}
        >
          <div className="flex flex-wrap gap-1.5">
            {problem.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{
                  background: 'rgba(139, 92, 246, 0.12)',
                  color: '#a78bfa',
                  border: '1px solid rgba(139, 92, 246, 0.25)',
                }}
              >
                {tag}
              </span>
            ))}
          </div>

          <div
            className="text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
            dangerouslySetInnerHTML={{ __html: problem.description }}
          />

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Examples
            </h3>
            {problem.examples.map((ex, i) => (
              <div
                key={i}
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--glass-border)',
                }}
                className="text-xs font-mono space-y-1"
              >
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Input:</strong> {ex.input}
                </div>
                <div>
                  <strong style={{ color: '#10b981' }}>Output:</strong> {ex.output}
                </div>
                {ex.explanation && (
                  <div style={{ color: 'var(--text-muted)' }}>
                    <strong>Explanation:</strong> {ex.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              Constraints
            </h3>
            <ul className="space-y-1 text-xs font-mono list-disc pl-4" style={{ color: 'var(--text-secondary)' }}>
              {problem.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Monaco Editor + Output */}
        <div className="lg:col-span-7 flex flex-col">
          <div style={{ height: '420px', borderBottom: '1px solid var(--glass-border)' }}>
            <Editor
              height="100%"
              language={currentLang.monacoLang}
              theme="vs-dark"
              value={code}
              onChange={handleCodeChange}
              options={{
                fontSize: 13.5,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                padding: { top: 14 },
              }}
            />
          </div>

          {/* Output Console */}
          <div style={{ padding: '16px 20px', background: 'var(--bg-card)' }}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveOutputTab('tests')}
                  className={`filter-btn ${activeOutputTab === 'tests' ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: '12px' }}
                >
                  Test Results {results.length > 0 ? `(${passedCount}/${results.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveOutputTab('custom')}
                  className={`filter-btn ${activeOutputTab === 'custom' ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: '12px' }}
                >
                  Custom Stdin
                </button>
              </div>
            </div>

            {runError && (
              <div
                className="text-xs font-mono p-3 rounded-lg mb-3"
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: '#f87171',
                }}
              >
                {runError}
              </div>
            )}

            {activeOutputTab === 'tests' ? (
              results.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Click &ldquo;Run All Tests&rdquo; to execute your solution against example cases and randomized hidden test cases via Wandbox.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {results.map((r, i) => (
                    <div
                      key={i}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: r.passed ? '1px solid rgba(16,185,129,0.28)' : '1px solid rgba(239,68,68,0.28)',
                        background: r.passed ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.06)',
                      }}
                      className="text-xs font-mono space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1.5" style={{ color: r.passed ? '#10b981' : '#ef4444' }}>
                          {r.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                          {r.label}
                        </span>
                        <span style={{ color: r.passed ? '#10b981' : '#ef4444' }}>
                          {r.passed ? 'PASSED' : 'FAILED'}
                        </span>
                      </div>
                      {!r.passed && (
                        <div className="space-y-0.5 pt-1" style={{ color: 'var(--text-secondary)' }}>
                          <div>Expected: {r.expected}</div>
                          <div>Output: {r.actual || '(empty)'}</div>
                          {r.error && <div style={{ color: '#f87171' }}>Error: {r.error}</div>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Standard Input (stdin)
                  </label>
                  <textarea
                    rows={4}
                    className="notes-area"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Program Output
                  </label>
                  <pre
                    className="notes-area"
                    style={{ minHeight: '96px', whiteSpace: 'pre-wrap', margin: 0 }}
                  >
                    {customOutput || 'Click "Run Custom" to run against stdin.'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

