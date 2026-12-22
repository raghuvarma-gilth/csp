import { useMemo, useRef, useState, useEffect, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  BarChart3,
  BookOpen,
  Code2,
  Download,
  Flame,
  LayoutDashboard,
  Maximize2,
  Menu,
  Minimize2,
  Play,
  Search,
  Sparkles,
  Target,
  Upload,
  X,
} from 'lucide-react';
import dsaTopics from './data/dsaTopics';
import { problemsMap } from './data/problemsMap';
import quotes from './data/quotes';
import {
  useDailyGoal,
  useExportImport,
  useHeatmap,
  useNotes,
  useProgress,
  useStreak,
} from './hooks/useStorage';
import Heatmap from './components/Heatmap';
import PracticeProblem from './components/PracticeProblem';
import ProgressRing from './components/ProgressRing';
import QuoteCard from './components/QuoteCard';
import StatsCards from './components/StatsCards';
import TopicSection from './components/TopicSection';
import './tracker.css';

interface DsaTrackerProps {
  onExit?: () => void;
}

export default function DsaTracker({ onExit }: DsaTrackerProps) {
  const { completed, toggleComplete, isComplete, getTimestamp, setCompleted, setTimestamps } = useProgress();
  const { currentStreak, longestStreak, recordActivity, setStreakData } = useStreak();
  const { setNote, getNote, setNotes } = useNotes();
  const { target, completed: goalCompleted, incrementGoal, decrementGoal, setTarget, setGoalData } = useDailyGoal();
  const { heatmap, recordDay, setHeatmap } = useHeatmap();
  const { exportData, importData } = useExportImport();

  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'completed' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * quotes.length));
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState<number>(target);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [practiceProblemId, setPracticeProblemId] = useState<string | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(() => Boolean(document.fullscreenElement));

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerTopRef.current;
    const onScroll = () => {
      if (onExit && el) {
        setShowScrollTop(el.scrollTop > 350);
      } else {
        setShowScrollTop(window.scrollY > 400);
      }
    };

    if (onExit && el) {
      el.addEventListener('scroll', onScroll, { passive: true });
      return () => el.removeEventListener('scroll', onScroll);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [onExit]);

  useEffect(() => {
    if (!onExit) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [onExit]);

  const handleToggleNativeFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      const target = containerTopRef.current || document.documentElement;
      void target.requestFullscreen?.().catch(() => {});
    }
  };

  const handleExitFullScreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onExit?.();
  };

  const stats = useMemo(() => {
    let totalProblems = 0;
    let completedCount = 0;
    let topicsCompleted = 0;

    const perTopic: Record<string, { total: number; done: number }> = {};

    dsaTopics.forEach((topic) => {
      let tTotal = 0;
      let tDone = 0;
      topic.subtopics.forEach((sub) => {
        const children = sub.children || [];
        tTotal += children.length;
        children.forEach((_, idx) => {
          if (completed[`${topic.id}__${sub.id}__${idx}`]) {
            tDone++;
          }
        });
      });
      perTopic[topic.id] = { total: tTotal, done: tDone };
      totalProblems += tTotal;
      completedCount += tDone;
      if (tTotal > 0 && tDone === tTotal) {
        topicsCompleted++;
      }
    });

    return {
      totalProblems,
      completedCount,
      topicsCompleted,
      totalTopics: dsaTopics.length,
      perTopic,
    };
  }, [completed]);

  const handleToggleItem = (topicId: string, subtopicId: string, childIdx: number) => {
    const wasDone = isComplete(topicId, subtopicId, childIdx);
    toggleComplete(topicId, subtopicId, childIdx);
    if (!wasDone) {
      recordActivity();
      recordDay(1);
      incrementGoal();
    } else {
      decrementGoal();
    }
  };

  const handleResume = () => {
    const nextTopic =
      dsaTopics.find((t) => {
        const info = stats.perTopic[t.id];
        return info && info.done < info.total;
      }) || dsaTopics[0];
    if (nextTopic) {
      setPracticeProblemId(null);
      setActiveTopicId(nextTopic.id);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await importData(file);
      if (payload.completed) setCompleted(payload.completed);
      if (payload.timestamps) setTimestamps(payload.timestamps);
      if (payload.notes) setNotes(payload.notes);
      if (payload.streak) setStreakData(payload.streak);
      if (payload.heatmap) setHeatmap(payload.heatmap);
      if (payload.dailyGoal) setGoalData(payload.dailyGoal);
      setStatusMessage('Progress backup restored successfully.');
    } catch {
      setStatusMessage('Could not import that JSON file.');
    } finally {
      e.target.value = '';
      setTimeout(() => setStatusMessage(null), 3500);
    }
  };

  const activeTopic = useMemo(
    () => dsaTopics.find((t) => t.id === activeTopicId) || null,
    [activeTopicId],
  );

  const matchingTopicsWhenSearching = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || activeTopic) return [];
    return dsaTopics.filter(
      (topic) =>
        topic.title.toLowerCase().includes(q) ||
        topic.description.toLowerCase().includes(q) ||
        topic.subtopics.some(
          (sub) =>
            sub.title.toLowerCase().includes(q) ||
            (sub.children || []).some((child) => child.name.toLowerCase().includes(q)),
        ),
    );
  }, [searchQuery, activeTopic]);

  const overallPct = stats.totalProblems > 0 ? Math.round((stats.completedCount / stats.totalProblems) * 100) : 0;
  const dailyPct = target > 0 ? Math.min(100, Math.round((goalCompleted / target) * 100)) : 0;

  const trackerBody = (
    <div
      ref={containerTopRef}
      className={
        onExit
          ? 'dsa-tracker-root dsa-fullscreen p-4 md:p-6'
          : 'dsa-tracker-root space-y-5'
      }
    >
      <div className={onExit ? 'max-w-[1440px] mx-auto space-y-5' : 'space-y-5'}>
      {/* Tracker Top Toolbar */}
      <div
        className="glass-card flex flex-wrap items-center justify-between gap-3"
        style={{
          padding: '14px 18px',
          position: onExit ? 'sticky' : 'relative',
          top: onExit ? '0px' : undefined,
          zIndex: onExit ? 30 : undefined,
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileRailOpen((p) => !p)}
            className="lg:hidden filter-btn flex items-center justify-center"
            style={{ padding: '8px' }}
            aria-label="Toggle DSA topic list"
          >
            <Menu size={16} />
          </button>

          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              flexShrink: 0,
            }}
          >
            <Code2 size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight gradient-text">DSA WAR TRACKER</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full" style={{ background: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
                {overallPct}%
              </span>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {stats.completedCount} / {stats.totalProblems} problems tracked locally
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="search-input"
            placeholder="Search DSA topics, patterns, problems..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPracticeProblemId(null);
              setActiveTopicId(null);
            }}
            className={`filter-btn flex items-center gap-1.5 ${activeTopicId === null && !practiceProblemId ? 'active' : ''}`}
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
          >
            <LayoutDashboard size={14} />
            Dashboard
          </button>

          <button
            type="button"
            onClick={handleResume}
            className="btn-complete"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
          >
            <Play size={13} />
            Resume
          </button>

          <button
            type="button"
            onClick={exportData}
            className="filter-btn flex items-center gap-1.5"
            style={{ padding: '7px 10px', fontSize: '12px' }}
            title="Export tracker backup JSON"
          >
            <Download size={13} />
            Export
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="filter-btn flex items-center gap-1.5"
            style={{ padding: '7px 10px', fontSize: '12px' }}
            title="Import tracker backup JSON"
          >
            <Upload size={13} />
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />

          {onExit && (
            <>
              <button
                type="button"
                onClick={handleToggleNativeFullscreen}
                className="filter-btn flex items-center gap-1.5"
                style={{ padding: '7px 10px', fontSize: '12px' }}
                title={isNativeFullscreen ? 'Restore browser window' : 'Maximize browser fullscreen'}
              >
                {isNativeFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>

              <button
                type="button"
                onClick={handleExitFullScreen}
                className="btn-incomplete flex items-center gap-1.5"
                style={{ padding: '7px 12px', fontSize: '12.5px' }}
                title="Exit DSA Tracker back to Practice"
              >
                <X size={14} />
                Exit
              </button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className="glass-card text-xs font-medium px-4 py-2.5"
          style={{ borderColor: 'rgba(16,185,129,0.4)', color: '#10b981' }}
        >
          {statusMessage}
        </div>
      )}

      {practiceProblemId ? (
        <PracticeProblem
          problemId={practiceProblemId}
          onClose={() => setPracticeProblemId(null)}
          onSelectProblem={(id) => setPracticeProblemId(id)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Embedded Topic Rail */}
          <aside
            className={`${mobileRailOpen ? 'block' : 'hidden'} lg:block lg:col-span-3 glass-card`}
            style={{
              padding: '14px 10px',
              maxHeight: onExit ? 'calc(100vh - 110px)' : '78vh',
              overflowY: 'auto',
              position: 'sticky',
              top: '88px',
            }}
          >
            <div className="px-2 pb-2 mb-2 flex items-center justify-between" style={{ borderBottom: '1px solid var(--glass-border)' }}>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                DSA Curriculum ({dsaTopics.length})
              </span>
              <span className="text-[11px] font-mono" style={{ color: '#8b5cf6' }}>
                {stats.topicsCompleted}/{stats.totalTopics}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTopicId(null);
                setMobileRailOpen(false);
              }}
              className={`sidebar-item ${activeTopicId === null ? 'active' : ''}`}
            >
              <BarChart3 size={16} color="#8b5cf6" />
              <span className="text-xs font-semibold flex-1">Dashboard Overview</span>
            </button>

            <div className="space-y-1 mt-1">
              {dsaTopics.map((topic, tIdx) => {
                const tInfo = stats.perTopic[topic.id] || { total: 0, done: 0 };
                const pct = tInfo.total > 0 ? Math.round((tInfo.done / tInfo.total) * 100) : 0;
                const isActive = activeTopicId === topic.id;
                const num = topic.number ?? tIdx + 1;

                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      setActiveTopicId(topic.id);
                      setMobileRailOpen(false);
                    }}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                  >
                    <span
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '6px',
                        background: `${topic.color}22`,
                        color: topic.color,
                        fontSize: '10px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {num}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        {topic.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div
                          style={{
                            flex: 1,
                            height: '3px',
                            borderRadius: '99px',
                            background: 'rgba(148, 163, 184, 0.16)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: pct === 100 ? '#10b981' : topic.color,
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono" style={{ color: pct === 100 ? '#10b981' : 'var(--text-muted)' }}>
                          {tInfo.done}/{tInfo.total}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="lg:col-span-9 space-y-5">
            {activeTopic ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(['all', 'pending', 'completed'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFilter(f)}
                        className={`filter-btn ${filter === f ? 'active' : ''}`}
                      >
                        {f === 'all' ? 'All Items' : f === 'pending' ? 'Pending' : 'Completed'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTopicId(null)}
                    className="filter-btn"
                  >
                    Back to Dashboard
                  </button>
                </div>

                <TopicSection
                  topic={activeTopic}
                  topicNumber={dsaTopics.findIndex((t) => t.id === activeTopic.id) + 1}
                  isComplete={isComplete}
                  onToggle={handleToggleItem}
                  getTimestamp={getTimestamp}
                  getNote={getNote}
                  setNote={setNote}
                  filter={filter}
                  searchQuery={searchQuery}
                  onOpenPractice={(id) => setPracticeProblemId(id)}
                />
              </>
            ) : searchQuery.trim() ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Found {matchingTopicsWhenSearching.length} matching{' '}
                    {matchingTopicsWhenSearching.length === 1 ? 'topic' : 'topics'} for &ldquo;{searchQuery}&rdquo;
                  </p>
                  <button type="button" onClick={() => setSearchQuery('')} className="filter-btn">
                    Clear search
                  </button>
                </div>

                {matchingTopicsWhenSearching.length === 0 ? (
                  <div className="glass-card p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    No DSA topics or problems match that query.
                  </div>
                ) : (
                  matchingTopicsWhenSearching.map((topic) => (
                    <TopicSection
                      key={topic.id}
                      topic={topic}
                      topicNumber={dsaTopics.findIndex((t) => t.id === topic.id) + 1}
                      isComplete={isComplete}
                      onToggle={handleToggleItem}
                      getTimestamp={getTimestamp}
                      getNote={getNote}
                      setNote={setNote}
                      filter={filter}
                      searchQuery={searchQuery}
                      onOpenPractice={(id) => setPracticeProblemId(id)}
                    />
                  ))
                )}
              </div>
            ) : (
              <>
                <StatsCards
                  totalProblems={stats.totalProblems}
                  completedCount={stats.completedCount}
                  topicsCompleted={stats.topicsCompleted}
                  totalTopics={stats.totalTopics}
                  currentStreak={currentStreak}
                  longestStreak={longestStreak}
                  dailyGoal={{ target, completed: goalCompleted }}
                />

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  {/* Streak & Daily Goal Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="xl:col-span-5 glass-card flex flex-col justify-between"
                    style={{ padding: '22px' }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <Flame size={18} color="#f59e0b" />
                          <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            Daily Momentum
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGoalInput(target);
                            setGoalModalOpen(true);
                          }}
                          className="filter-btn flex items-center gap-1"
                          style={{ padding: '5px 10px', fontSize: '11.5px' }}
                        >
                          <Target size={12} />
                          Edit Goal
                        </button>
                      </div>

                      <div className="flex items-center gap-4 my-3">
                        <ProgressRing progress={dailyPct} size={74} strokeWidth={6} color="#10b981" />
                        <div>
                          <div className="text-xl font-extrabold font-mono" style={{ color: 'var(--text-primary)' }}>
                            {goalCompleted} / {target} solved
                          </div>
                          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                            {goalCompleted >= target
                              ? 'Daily target complete! Keep the streak rolling.'
                              : `${target - goalCompleted} more to lock in today's goal.`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between text-xs pt-3 mt-2"
                      style={{ borderTop: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}
                    >
                      <span>Current streak: {currentStreak}d</span>
                      <span>Longest streak: {longestStreak}d</span>
                    </div>
                  </motion.div>

                  {/* Heatmap Card */}
                  <div className="xl:col-span-7">
                    <Heatmap heatmap={heatmap} />
                  </div>
                </div>

                {/* Motivational Quote */}
                <QuoteCard quote={quotes[quoteIdx]} onRefresh={() => setQuoteIdx((p) => (p + 1) % quotes.length)} />

                {/* Practice Arena Banner */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.2 }}
                  className="glow-card pulse-glow space-y-4"
                  style={{ padding: '20px 24px' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '14px',
                          background: 'rgba(16, 185, 129, 0.14)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#10b981',
                        }}
                      >
                        <Sparkles size={20} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                          Practice Arena — Interactive Code Runner ({Object.keys(problemsMap).length} Problems)
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          Write Python, C++, C, or Java in Monaco Editor and validate against example + randomized test cases.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPracticeProblemId('two-sum')}
                      className="btn-complete"
                      style={{ padding: '9px 16px', fontSize: '13px' }}
                    >
                      <Play size={14} />
                      Open Practice Arena
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {Object.values(problemsMap).map((prob) => (
                      <button
                        key={prob.id}
                        type="button"
                        onClick={() => setPracticeProblemId(prob.id)}
                        className="filter-btn flex items-center gap-1.5"
                        style={{ padding: '6px 12px', fontSize: '12px' }}
                      >
                        <span>{prob.title}</span>
                        <span
                          className="text-[10px] font-bold"
                          style={{ color: prob.difficultyColor }}
                        >
                          {prob.difficulty}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>

                {/* Topic Selector Grid */}
                <div className="glass-card" style={{ padding: '22px' }}>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <BookOpen size={17} color="#8b5cf6" />
                      <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                        Select a Topic to Begin
                      </h3>
                    </div>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Click any topic to expand problems & pattern guides
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {dsaTopics.map((topic, tIdx) => {
                      const info = stats.perTopic[topic.id] || { total: 0, done: 0 };
                      const pct = info.total > 0 ? Math.round((info.done / info.total) * 100) : 0;
                      const num = topic.number ?? tIdx + 1;

                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => setActiveTopicId(topic.id)}
                          className="text-left transition-all"
                          style={{
                            padding: '14px 16px',
                            borderRadius: '14px',
                            border: '1px solid var(--glass-border)',
                            background: 'rgba(148,163,184,0.03)',
                            cursor: 'pointer',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full"
                              style={{ background: `${topic.color}20`, color: topic.color }}
                            >
                              {String(num).padStart(2, '0')}
                            </span>
                            <span className="text-xs font-mono" style={{ color: pct === 100 ? '#10b981' : 'var(--text-muted)' }}>
                              {info.done}/{info.total}
                            </span>
                          </div>
                          <div className="font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                            {topic.title}
                          </div>
                          <p className="text-[11px] line-clamp-1 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {topic.description || `${topic.subtopics.length} core patterns`}
                          </p>
                          <div
                            className="mt-3"
                            style={{
                              height: '4px',
                              borderRadius: '99px',
                              background: 'rgba(148,163,184,0.16)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                background: pct === 100 ? '#10b981' : topic.color,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Daily Goal Modal */}
      <AnimatePresence>
        {goalModalOpen && (
          <div className="modal-overlay" onClick={() => setGoalModalOpen(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="glass-card"
              style={{ width: '100%', maxWidth: '380px', padding: '24px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                  Set Daily Problem Goal
                </h3>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                Choose how many DSA problems you aim to solve each day:
              </p>

              <div className="flex items-center gap-2 mb-4">
                {[3, 5, 8, 12].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGoalInput(preset)}
                    className={`filter-btn flex-1 ${goalInput === preset ? 'active' : ''}`}
                    style={{ padding: '8px 0' }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <input
                type="number"
                min={1}
                max={50}
                value={goalInput}
                onChange={(e) => setGoalInput(Math.max(1, Number(e.target.value) || 1))}
                className="notes-area mb-4"
                style={{ padding: '10px 14px' }}
              />

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setGoalModalOpen(false)} className="filter-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTarget(goalInput);
                    setGoalModalOpen(false);
                  }}
                  className="btn-complete"
                >
                  Save Target
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Scroll to top */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => {
            if (onExit && containerTopRef.current) {
              containerTopRef.current.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          aria-label="Scroll to top"
          className="filter-btn"
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 60,
            padding: '10px',
            borderRadius: '999px',
          }}
        >
          <ArrowUp size={16} />
        </button>
      )}
      </div>
    </div>
  );

  if (onExit && typeof document !== 'undefined') {
    return createPortal(trackerBody, document.body);
  }

  return trackerBody;
}
