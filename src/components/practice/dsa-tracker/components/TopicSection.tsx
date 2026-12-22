import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Lightbulb,
  RotateCcw,
  StickyNote,
  Terminal,
  AlertTriangle,
} from 'lucide-react';
import type { DsaTopic } from '../data/types';

interface TopicSectionProps {
  topic: DsaTopic;
  topicNumber: number;
  isComplete: (topicId: string, subtopicId: string, childIdx: number) => boolean;
  onToggle: (topicId: string, subtopicId: string, childIdx: number) => void;
  getTimestamp: (topicId: string, subtopicId: string, childIdx: number) => string | null;
  getNote: (topicId: string, subtopicId: string) => string;
  setNote: (topicId: string, subtopicId: string, note: string) => void;
  filter: 'all' | 'completed' | 'pending';
  searchQuery: string;
  onOpenPractice: (practiceId: string) => void;
}

function getBadgeClass(difficulty: string) {
  const lower = difficulty.toLowerCase();
  if (lower === 'easy') return 'badge-easy';
  if (lower === 'hard') return 'badge-hard';
  return 'badge-medium';
}

function fireCelebration() {
  try {
    confetti({
      particleCount: 65,
      spread: 60,
      origin: { y: 0.7 },
    });
  } catch {
    // Ignore confetti errors in headless environments
  }
}

export default function TopicSection({
  topic,
  topicNumber,
  isComplete,
  onToggle,
  getTimestamp,
  getNote,
  setNote,
  filter,
  searchQuery,
  onOpenPractice,
}: TopicSectionProps) {
  const [expandedSubs, setExpandedSubs] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (topic.subtopics[0]) initial[topic.subtopics[0].id] = true;
    return initial;
  });
  const [openPatternSubs, setOpenPatternSubs] = useState<Record<string, boolean>>({});
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});

  const IconComponent = topic.icon;
  const displayNumber = topic.number ?? topicNumber;

  let totalInTopic = 0;
  let doneInTopic = 0;
  topic.subtopics.forEach((sub) => {
    const children = sub.children || [];
    totalInTopic += children.length;
    children.forEach((_, idx) => {
      if (isComplete(topic.id, sub.id, idx)) doneInTopic++;
    });
  });

  const topicPct = totalInTopic > 0 ? Math.round((doneInTopic / totalInTopic) * 100) : 0;

  const toggleSub = (subId: string) => {
    setExpandedSubs((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    topic.subtopics.forEach((sub) => {
      next[sub.id] = true;
    });
    setExpandedSubs(next);
  };

  const collapseAll = () => {
    setExpandedSubs({});
  };

  const handleToggleItem = (subId: string, childIdx: number, subTotal: number, subDoneCount: number) => {
    const currentlyDone = isComplete(topic.id, subId, childIdx);
    onToggle(topic.id, subId, childIdx);
    if (!currentlyDone && subDoneCount + 1 === subTotal) {
      fireCelebration();
    }
  };

  const q = searchQuery.trim().toLowerCase();

  return (
    <motion.div
      key={topic.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-card"
      style={{ overflow: 'hidden' }}
    >
      <div className="topic-header flex-wrap">
        <div
          className="topic-icon"
          style={{
            background: `${topic.color}18`,
            border: `1px solid ${topic.color}40`,
          }}
        >
          <IconComponent size={24} color={topic.color} />
        </div>

        <div className="topic-info">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-xs font-mono font-bold px-2 py-0.5 rounded-full"
              style={{
                background: `${topic.color}18`,
                color: topic.color,
              }}
            >
              Topic {String(displayNumber).padStart(2, '0')}
            </span>
            <h2 className="topic-title">{topic.title}</h2>
          </div>
          {topic.description && (
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {topic.description}
            </p>
          )}
          <div className="topic-meta flex items-center gap-3 flex-wrap">
            <span>
              {doneInTopic} / {totalInTopic} completed ({topicPct}%)
            </span>
            <span>•</span>
            <span>{topic.subtopics.length} sections</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={expandAll}
            className="filter-btn"
            style={{ padding: '7px 12px', fontSize: '12px' }}
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="filter-btn"
            style={{ padding: '7px 12px', fontSize: '12px' }}
          >
            Collapse
          </button>
        </div>
      </div>

      {/* Topic progress bar */}
      <div style={{ height: '4px', background: 'rgba(148,163,184,0.12)', width: '100%' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${topicPct}%` }}
          transition={{ duration: 0.6 }}
          style={{
            height: '100%',
            background: topicPct === 100 ? '#10b981' : topic.color,
          }}
        />
      </div>

      {/* Subtopics list */}
      <div style={{ padding: '16px 20px' }} className="space-y-3">
        {topic.subtopics.map((sub) => {
          const children = sub.children || [];
          const subDoneCount = children.reduce(
            (acc, _, idx) => acc + (isComplete(topic.id, sub.id, idx) ? 1 : 0),
            0,
          );
          const visibleChildren = children
            .map((child, idx) => ({ child, idx }))
            .filter(({ child, idx }) => {
              const done = isComplete(topic.id, sub.id, idx);
              if (filter === 'completed' && !done) return false;
              if (filter === 'pending' && done) return false;
              if (
                q &&
                !child.name.toLowerCase().includes(q) &&
                !sub.title.toLowerCase().includes(q) &&
                !topic.title.toLowerCase().includes(q)
              ) {
                return false;
              }
              return true;
            });

          if (visibleChildren.length === 0 && (q || filter !== 'all')) {
            return null;
          }

          const isExpanded = !!expandedSubs[sub.id] || q.length > 0;
          const noteText = getNote(topic.id, sub.id);
          const isNoteOpen = !!openNotes[sub.id];
          const isPatternOpen = !!openPatternSubs[sub.id];

          return (
            <div
              key={sub.id}
              style={{
                border: '1px solid var(--glass-border)',
                borderRadius: '14px',
                background: 'rgba(148, 163, 184, 0.03)',
                overflow: 'hidden',
              }}
            >
              <button type="button" onClick={() => toggleSub(sub.id)} className="subtopic-header">
                {isExpanded ? (
                  <ChevronDown size={16} color="var(--text-muted)" />
                ) : (
                  <ChevronRight size={16} color="var(--text-muted)" />
                )}
                <span className="font-semibold text-sm flex-1 text-left" style={{ color: 'var(--text-primary)' }}>
                  {sub.title}
                </span>
                {sub.patternGuide && (
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full hidden sm:inline-flex items-center gap-1"
                    style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#a78bfa' }}
                  >
                    <Lightbulb size={11} />
                    Pattern Guide
                  </span>
                )}
                <span className={getBadgeClass(sub.difficulty)}>{sub.difficulty.toUpperCase()}</span>
                <span
                  className="text-xs font-mono"
                  style={{ color: subDoneCount === children.length ? '#10b981' : 'var(--text-muted)' }}
                >
                  {subDoneCount}/{children.length}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{ overflow: 'hidden', borderTop: '1px solid var(--glass-border)' }}
                  >
                    {/* Per-subtopic Pattern Recognition Guide */}
                    {sub.patternGuide && (
                      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--glass-border)' }}>
                        <button
                          type="button"
                          onClick={() => setOpenPatternSubs((p) => ({ ...p, [sub.id]: !p[sub.id] }))}
                          className={`filter-btn flex items-center gap-1.5 ${isPatternOpen ? 'active' : ''}`}
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                        >
                          <Lightbulb size={13} />
                          {isPatternOpen ? 'Hide Pattern Recognition Guide' : 'Show Pattern Recognition Guide'}
                          <span className="text-[11px] font-mono ml-1" style={{ color: 'var(--text-muted)' }}>
                            Time {sub.patternGuide.complexity.time} • Space {sub.patternGuide.complexity.space}
                          </span>
                        </button>

                        {isPatternOpen && (
                          <div
                            className="mt-3 space-y-3"
                            style={{
                              padding: '14px',
                              borderRadius: '12px',
                              background: 'rgba(139, 92, 246, 0.05)',
                              border: '1px solid rgba(139, 92, 246, 0.2)',
                            }}
                          >
                            {sub.patternGuide.brainSays && (
                              <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--text-primary)' }}>
                                <Brain size={15} color="#a78bfa" className="shrink-0 mt-0.5" />
                                <p>
                                  <strong>Intuition:</strong> {sub.patternGuide.brainSays}
                                </p>
                              </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: '10px',
                                  background: 'var(--bg-card)',
                                  border: '1px solid rgba(16, 185, 129, 0.2)',
                                }}
                              >
                                <p className="font-bold mb-1.5" style={{ color: '#10b981' }}>
                                  When to use (Clues)
                                </p>
                                <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-secondary)' }}>
                                  {sub.patternGuide.clues.map((c, idx) => (
                                    <li key={idx}>{c}</li>
                                  ))}
                                </ul>
                              </div>

                              {sub.patternGuide.antiClues && sub.patternGuide.antiClues.length > 0 && (
                                <div
                                  style={{
                                    padding: '10px 12px',
                                    borderRadius: '10px',
                                    background: 'var(--bg-card)',
                                    border: '1px solid rgba(245, 158, 11, 0.2)',
                                  }}
                                >
                                  <p className="font-bold mb-1.5 flex items-center gap-1" style={{ color: '#f59e0b' }}>
                                    <AlertTriangle size={12} /> Watch out (Anti-clues)
                                  </p>
                                  <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-secondary)' }}>
                                    {sub.patternGuide.antiClues.map((c, idx) => (
                                      <li key={idx}>{c}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            {sub.patternGuide.examples && sub.patternGuide.examples.length > 0 && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                                {sub.patternGuide.examples.map((ex, idx) => (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: '10px 12px',
                                      borderRadius: '10px',
                                      background: 'var(--bg-card)',
                                      border: '1px solid var(--glass-border)',
                                    }}
                                    className="space-y-1"
                                  >
                                    <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                                      {ex.problem}
                                    </p>
                                    <p style={{ color: '#a78bfa' }}>Clue: {ex.clue}</p>
                                    <p style={{ color: 'var(--text-secondary)' }}>Why: {ex.why}</p>
                                    <p style={{ color: '#f87171' }}>Trap: {ex.trap}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div style={{ padding: '10px 14px' }} className="space-y-1.5">
                      {visibleChildren.map(({ child, idx }) => {
                        const done = isComplete(topic.id, sub.id, idx);
                        const ts = getTimestamp(topic.id, sub.id, idx);

                        return (
                          <div
                            key={`${sub.id}-${idx}`}
                            className={`child-item flex-wrap ${done ? 'completed-item' : ''}`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleItem(sub.id, idx, children.length, subDoneCount)}
                              aria-label={done ? `Mark ${child.name} incomplete` : `Mark ${child.name} complete`}
                              style={{
                                width: '20px',
                                height: '20px',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                border: done ? '1px solid #10b981' : '1px solid var(--glass-border-hover)',
                                background: done ? '#10b981' : 'transparent',
                                color: '#fff',
                                cursor: 'pointer',
                              }}
                            >
                              {done && <Check size={12} strokeWidth={3} />}
                            </button>

                            <span className={`child-name ${done ? 'done' : ''}`} title={child.name}>
                              {child.name}
                            </span>

                            {ts && (
                              <span className="child-timestamp" title={new Date(ts).toLocaleString()}>
                                <Clock size={11} />
                                {new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                              </span>
                            )}

                            <div className="child-actions">
                              {child.practiceId && (
                                <button
                                  type="button"
                                  onClick={() => onOpenPractice(child.practiceId!)}
                                  className="filter-btn flex items-center gap-1"
                                  style={{
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    color: '#a78bfa',
                                    borderColor: 'rgba(139, 92, 246, 0.35)',
                                  }}
                                >
                                  <Terminal size={12} />
                                  Arena
                                </button>
                              )}

                              {child.gfgLink && (
                                <a
                                  href={child.gfgLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="filter-btn flex items-center gap-1"
                                  style={{
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    color: '#10b981',
                                    textDecoration: 'none',
                                  }}
                                >
                                  GFG
                                  <ExternalLink size={11} />
                                </a>
                              )}

                              {child.leetcodeLink && (
                                <a
                                  href={child.leetcodeLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="filter-btn flex items-center gap-1"
                                  style={{
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    color: '#f59e0b',
                                    textDecoration: 'none',
                                  }}
                                >
                                  LeetCode
                                  <ExternalLink size={11} />
                                </a>
                              )}

                              <button
                                type="button"
                                onClick={() => handleToggleItem(sub.id, idx, children.length, subDoneCount)}
                                className={done ? 'btn-incomplete' : 'btn-complete'}
                              >
                                {done ? (
                                  <>
                                    <RotateCcw size={12} /> Undo
                                  </>
                                ) : (
                                  <>
                                    <Check size={12} /> Done
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Notes drawer for this section */}
                      <div style={{ paddingTop: '8px', marginTop: '8px', borderTop: '1px dashed var(--glass-border)' }}>
                        <button
                          type="button"
                          onClick={() => setOpenNotes((p) => ({ ...p, [sub.id]: !p[sub.id] }))}
                          className="flex items-center gap-1.5 text-xs font-semibold"
                          style={{
                            color: noteText ? '#8b5cf6' : 'var(--text-muted)',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <StickyNote size={13} />
                          {isNoteOpen ? 'Hide section notes' : noteText ? 'View / edit notes' : 'Add notes'}
                        </button>
                        {isNoteOpen && (
                          <div style={{ marginTop: '8px' }}>
                            <textarea
                              rows={3}
                              className="notes-area"
                              placeholder={`Write quick notes, complexity reminders, or edge cases for ${sub.title}...`}
                              value={noteText}
                              onChange={(e) => setNote(topic.id, sub.id, e.target.value)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
