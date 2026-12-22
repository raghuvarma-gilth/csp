import { motion } from 'framer-motion';
import { Award, CheckCircle2, Flame, Target } from 'lucide-react';
import ProgressRing from './ProgressRing';

interface StatsCardsProps {
  totalProblems: number;
  completedCount: number;
  topicsCompleted: number;
  totalTopics: number;
  currentStreak: number;
  longestStreak: number;
  dailyGoal: {
    target: number;
    completed: number;
  };
}

export default function StatsCards({
  totalProblems,
  completedCount,
  topicsCompleted,
  totalTopics,
  currentStreak,
  longestStreak,
  dailyGoal,
}: StatsCardsProps) {
  const overallPct = totalProblems > 0 ? Math.round((completedCount / totalProblems) * 100) : 0;
  const goalPct = dailyGoal.target > 0 ? Math.min(100, Math.round((dailyGoal.completed / dailyGoal.target) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" style={{ marginBottom: '20px' }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="glass-card stat-card stat-card-purple"
        style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Overall Mastery
          </p>
          <p className="text-2xl font-extrabold font-mono mt-1" style={{ color: 'var(--text-primary)' }}>
            {completedCount}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              / {totalProblems}
            </span>
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {totalProblems - completedCount} problems remaining
          </p>
        </div>
        <ProgressRing progress={overallPct} size={64} strokeWidth={6} color="#8b5cf6" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="glass-card stat-card stat-card-green"
        style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Today&apos;s Target
          </p>
          <p className="text-2xl font-extrabold font-mono mt-1" style={{ color: '#10b981' }}>
            {dailyGoal.completed}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              / {dailyGoal.target}
            </span>
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {dailyGoal.completed >= dailyGoal.target ? 'Daily goal crushed!' : 'Keep solving today'}
          </p>
        </div>
        <ProgressRing progress={goalPct} size={64} strokeWidth={6} color="#10b981" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="glass-card stat-card stat-card-orange"
        style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Active Streak
          </p>
          <p className="text-2xl font-extrabold font-mono mt-1" style={{ color: '#f59e0b' }}>
            {currentStreak}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              days
            </span>
          </p>
          <p className="text-xs mt-1 flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
            <Award size={12} color="#f59e0b" /> Best: {longestStreak} days
          </p>
        </div>
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.2)',
          }}
        >
          <Flame size={24} color="#f59e0b" />
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="glass-card stat-card stat-card-blue"
        style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Topics Mastered
          </p>
          <p className="text-2xl font-extrabold font-mono mt-1" style={{ color: '#3b82f6' }}>
            {topicsCompleted}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              / {totalTopics}
            </span>
          </p>
          <p className="text-xs mt-1 flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
            <Target size={12} color="#3b82f6" /> Roadmap sheets
          </p>
        </div>
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(59, 130, 246, 0.12)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
          }}
        >
          <CheckCircle2 size={24} color="#3b82f6" />
        </div>
      </motion.div>
    </div>
  );
}

