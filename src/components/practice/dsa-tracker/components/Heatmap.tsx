import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Calendar } from 'lucide-react';

interface HeatmapProps {
  heatmap: Record<string, number>;
}

const WEEK_COUNT = 20;
const DAYS_IN_WEEK = 7;

export default function Heatmap({ heatmap }: HeatmapProps) {
  const { weeks, totalActiveDays, totalSolvedInPeriod } = useMemo(() => {
    const today = new Date();
    const totalDays = WEEK_COUNT * DAYS_IN_WEEK;
    const grid: { date: string; count: number; label: string }[][] = [];
    let activeDays = 0;
    let totalSolved = 0;

    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (totalDays - 1));

    for (let w = 0; w < WEEK_COUNT; w++) {
      const col: { date: string; count: number; label: string }[] = [];
      for (let d = 0; d < DAYS_IN_WEEK; d++) {
        const current = new Date(startDate);
        current.setDate(startDate.getDate() + w * DAYS_IN_WEEK + d);
        const iso = current.toISOString().split('T')[0];
        const count = heatmap[iso] || 0;
        if (count > 0) activeDays++;
        totalSolved += count;
        col.push({
          date: iso,
          count,
          label: `${current.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}: ${count} ${count === 1 ? 'problem' : 'problems'}`,
        });
      }
      grid.push(col);
    }

    return { weeks: grid, totalActiveDays: activeDays, totalSolvedInPeriod: totalSolved };
  }, [heatmap]);

  const getCellColor = (count: number) => {
    if (count === 0) return 'rgba(148, 163, 184, 0.14)';
    if (count === 1) return 'rgba(16, 185, 129, 0.35)';
    if (count <= 3) return 'rgba(16, 185, 129, 0.6)';
    if (count <= 5) return 'rgba(16, 185, 129, 0.85)';
    return '#10b981';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.1 }}
      className="glass-card"
      style={{ padding: '22px' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2" style={{ marginBottom: '16px' }}>
        <div className="flex items-center gap-2.5">
          <Calendar size={17} color="#10b981" />
          <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Activity Heatmap
          </span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Last {WEEK_COUNT} weeks
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
          <span>
            <strong style={{ color: '#10b981' }}>{totalSolvedInPeriod}</strong> solves
          </span>
          <span>
            <strong style={{ color: '#8b5cf6' }}>{totalActiveDays}</strong> active days
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((day) => (
                <div
                  key={day.date}
                  className="heatmap-cell"
                  style={{ background: getCellColor(day.count) }}
                  title={day.label}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between mt-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <span>Hover any cell for daily breakdown</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 4, 6].map((level) => (
            <span
              key={level}
              style={{
                width: '11px',
                height: '11px',
                borderRadius: '3px',
                background: getCellColor(level),
                display: 'inline-block',
              }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </motion.div>
  );
}

