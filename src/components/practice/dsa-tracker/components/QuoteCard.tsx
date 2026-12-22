import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { Quote } from '../data/types';

interface QuoteCardProps {
  quote: Quote;
  onRefresh: () => void;
}

export default function QuoteCard({ quote, onRefresh }: QuoteCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.15 }}
      className="glow-card"
      style={{ padding: '22px 24px', position: 'relative', overflow: 'hidden' }}
      id="quote-card"
    >
      <div
        style={{
          position: 'absolute',
          top: '-30px',
          right: '-30px',
          width: '160px',
          height: '160px',
          borderRadius: '50%',
          opacity: 0.08,
          filter: 'blur(50px)',
          pointerEvents: 'none',
          background: 'linear-gradient(135deg, #8b5cf6, #10b981)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-20px',
          left: '-20px',
          width: '100px',
          height: '100px',
          borderRadius: '50%',
          opacity: 0.06,
          filter: 'blur(40px)',
          pointerEvents: 'none',
          background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', position: 'relative' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(139,92,246,0.1)',
            flexShrink: 0,
            border: '1px solid rgba(139,92,246,0.18)',
          }}
        >
          <Sparkles size={18} color="#a78bfa" />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={quote.text}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <p
                style={{
                  fontSize: '14.5px',
                  color: 'var(--text-primary)',
                  fontStyle: 'italic',
                  lineHeight: 1.65,
                  fontWeight: 500,
                }}
              >
                &ldquo;{quote.text}&rdquo;
              </p>
              <p
                style={{
                  fontSize: '12px',
                  color: 'var(--accent-purple)',
                  marginTop: '8px',
                  fontWeight: 600,
                  letterSpacing: '0.3px',
                }}
              >
                — {quote.author}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <motion.button
          type="button"
          onClick={onRefresh}
          whileHover={{ rotate: 180 }}
          transition={{ duration: 0.35 }}
          style={{
            padding: '8px',
            borderRadius: '10px',
            background: 'rgba(148,163,184,0.08)',
            border: '1px solid var(--glass-border)',
            cursor: 'pointer',
            color: 'var(--text-muted)',
            flexShrink: 0,
            display: 'flex',
          }}
          title="New quote"
          aria-label="New quote"
          id="refresh-quote"
        >
          <RefreshCw size={14} />
        </motion.button>
      </div>
    </motion.div>
  );
}

