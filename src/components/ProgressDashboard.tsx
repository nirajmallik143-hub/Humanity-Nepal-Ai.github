import React, { useMemo } from 'react';
import {
  FlashcardDeckItem,
  ProgressLogItem,
  StudyCategory,
} from '../types/app';

interface ProgressDashboardProps {
  currentStreak: number;
  bestStreak: number;
  emaxLevel: number;
  emaxScore: number;
  progressLogs: ProgressLogItem[];
  flashcardDecks: FlashcardDeckItem[];
  onOpenFlashcards: (deckId?: string) => void;
}

const CATEGORY_COLORS: Record<StudyCategory, { stroke: string; bar: string; text: string }> = {
  'Quantum Physics': { stroke: '#00D4FF', bar: 'bg-cyan-400', text: 'text-cyan-300' },
  Mathematics: { stroke: '#818CF8', bar: 'bg-indigo-400', text: 'text-indigo-300' },
  Science: { stroke: '#34D399', bar: 'bg-emerald-400', text: 'text-emerald-300' },
  'Computer Science': { stroke: '#FBBF24', bar: 'bg-amber-400', text: 'text-amber-300' },
  General: { stroke: '#F472B6', bar: 'bg-pink-400', text: 'text-pink-300' },
};

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  currentStreak,
  bestStreak,
  emaxLevel,
  emaxScore,
  progressLogs,
  flashcardDecks,
  onOpenFlashcards,
}) => {
  // 1. Build 14-day daily study activity data
  const dailyBars = useMemo(() => {
    const today = new Date();
    const mapByDate: Record<string, { sessions: number; points: number }> = {};
    for (const log of progressLogs) {
      if (!mapByDate[log.dateKey]) {
        mapByDate[log.dateKey] = { sessions: 0, points: 0 };
      }
      mapByDate[log.dateKey].sessions += 1;
      mapByDate[log.dateKey].points += log.pointsEarned;
    }

    const days: Array<{ key: string; label: string; sessions: number; points: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const entry = mapByDate[key] || { sessions: 0, points: 0 };
      days.push({
        key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        sessions: entry.sessions,
        points: entry.points,
      });
    }
    return days;
  }, [progressLogs]);

  const maxDailyPoints = useMemo(
    () => Math.max(100, ...dailyBars.map((d) => d.points)),
    [dailyBars]
  );

  // 2. Build cumulative EMAX progression series (last 12 milestones)
  const levelSeries = useMemo(() => {
    if (progressLogs.length === 0) {
      return [
        { label: 'Start', level: 1, score: 0 },
        { label: 'Now', level: emaxLevel, score: emaxScore },
      ];
    }
    const recent = progressLogs.slice(-12);
    return recent.map((log, idx) => ({
      label: `#${idx + 1}`,
      level: log.emaxLevelSnapshot,
      score: log.cumulativeScoreSnapshot,
    }));
  }, [progressLogs, emaxLevel, emaxScore]);

  const svgProgression = useMemo(() => {
    const width = 460;
    const height = 170;
    const padX = 28;
    const padY = 20;
    const maxScore = Math.max(200, ...levelSeries.map((p) => p.score));
    const count = Math.max(2, levelSeries.length);

    const points = levelSeries.map((pt, i) => {
      const x = padX + (i / (count - 1)) * (width - padX * 2);
      const y = height - padY - (pt.score / maxScore) * (height - padY * 2);
      return { ...pt, x, y };
    });

    const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

    return { width, height, padY, points, linePath, areaPath, maxScore };
  }, [levelSeries]);

  // 3. Category breakdown
  const categoryStats = useMemo(() => {
    const counts: Record<StudyCategory, number> = {
      'Quantum Physics': 0,
      Mathematics: 0,
      Science: 0,
      'Computer Science': 0,
      General: 0,
    };

    for (const log of progressLogs) {
      counts[log.category] = (counts[log.category] || 0) + 1;
    }

    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const items = (Object.keys(counts) as StudyCategory[]).map((cat) => ({
      category: cat,
      count: counts[cat],
      pct: total > 0 ? Math.round((counts[cat] / total) * 100) : 0,
    }));

    // SVG donut segments
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const segments = items
      .filter((i) => i.count > 0)
      .map((item) => {
        const len = total > 0 ? (item.count / total) * circumference : 0;
        const seg = {
          ...item,
          dasharray: `${len.toFixed(2)} ${(circumference - len).toFixed(2)}`,
          dashoffset: -offset,
        };
        offset += len;
        return seg;
      });

    return { total, items, segments, radius, circumference };
  }, [progressLogs]);

  const totalCardsMastered = flashcardDecks.reduce((acc, d) => acc + d.masteredCount, 0);

  return (
    <section className="mt-4 space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4 border border-cyan-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Daily Study Streak
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-cyan-300">{currentStreak}</span>
            <span className="text-xs text-slate-400">days (best {bestStreak})</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-emerald-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            EMAX Level
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-emerald-300">LVL {emaxLevel}</span>
            <span className="text-xs text-slate-400">{emaxScore} pts</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-indigo-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Topics Logged
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-indigo-300">{progressLogs.length}</span>
            <span className="text-xs text-slate-400">activities</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-purple-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Flashcards Mastered
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-purple-300">{totalCardsMastered}</span>
            <span className="text-xs text-slate-400">across {flashcardDecks.length} decks</span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart 1: 14-Day Daily Streak & Activity */}
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">14-Day Study Activity &amp; Streaks</h3>
              <p className="text-xs text-slate-400">Daily study points earned across coaching, circuits, and flashcards</p>
            </div>
            <span className="text-xs font-mono text-cyan-300 tabular-nums">
              {dailyBars.filter((d) => d.points > 0).length}/14 active days
            </span>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4 border-b border-slate-800 pb-2">
            {dailyBars.map((day) => {
              const barPct = day.points > 0 ? Math.max(10, Math.round((day.points / maxDailyPoints) * 100)) : 4;
              return (
                <div key={day.key} className="flex-1 flex flex-col items-center gap-1.5 group h-full justify-end">
                  <div className="relative w-full flex justify-center h-full items-end">
                    <div
                      className={`w-full max-w-[22px] rounded-t-md transition-all duration-200 ${
                        day.points > 0 ? 'bg-cyan-400 group-hover:bg-cyan-300' : 'bg-slate-800'
                      }`}
                      style={{ height: `${barPct}%` }}
                      title={`${day.label}: ${day.points} pts (${day.sessions} sessions)`}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-500 rotate-0 truncate w-full text-center">
                    {day.key.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{dailyBars[0]?.label}</span>
            <span>Peak Day: {maxDailyPoints} pts</span>
            <span>{dailyBars[dailyBars.length - 1]?.label}</span>
          </div>
        </div>

        {/* Chart 2: Cumulative EMAX Level Progression */}
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Cumulative EMAX Progression</h3>
              <p className="text-xs text-slate-400">Score &amp; level trajectory over recent study milestones</p>
            </div>
            <span className="text-xs font-mono text-emerald-300 tabular-nums">
              LVL {emaxLevel} • {emaxScore} PTS
            </span>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgProgression.width} ${svgProgression.height}`}
              className="w-full h-44"
              role="img"
              aria-label="Cumulative EMAX score progression chart"
            >
              <defs>
                <linearGradient id="emaxAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = svgProgression.height - svgProgression.padY - frac * (svgProgression.height - svgProgression.padY * 2);
                return (
                  <line
                    key={frac}
                    x1={28}
                    y1={y}
                    x2={svgProgression.width - 28}
                    y2={y}
                    stroke="#1E293B"
                    strokeDasharray="3 3"
                  />
                );
              })}
              <path d={svgProgression.areaPath} fill="url(#emaxAreaGrad)" />
              <path d={svgProgression.linePath} fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
              {svgProgression.points.map((pt, idx) => (
                <g key={idx}>
                  <circle cx={pt.x} cy={pt.y} r="4" fill="#0A0F1C" stroke="#34D399" strokeWidth="2" />
                  <title>{`${pt.label}: ${pt.score} pts (Level ${pt.level})`}</title>
                </g>
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>Origin: 0 pts</span>
            <span>Latest: Level {emaxLevel} ({emaxScore} pts)</span>
          </div>
        </div>
      </div>

      {/* Category Breakdown & Flashcards Launcher */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Donut + Breakdown */}
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Topics Studied Breakdown</h3>
            <p className="text-xs text-slate-400">Distribution of AI coaching, quiz, and flashcard subjects</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={categoryStats.radius}
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="16"
                />
                {categoryStats.segments.map((seg) => (
                  <circle
                    key={seg.category}
                    cx="70"
                    cy="70"
                    r={categoryStats.radius}
                    fill="none"
                    stroke={CATEGORY_COLORS[seg.category].stroke}
                    strokeWidth="16"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
                <span className="text-xl font-extrabold text-white">{categoryStats.total}</span>
                <span className="text-[10px] text-slate-400 uppercase">Sessions</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {categoryStats.items.map((item) => {
                const style = CATEGORY_COLORS[item.category];
                return (
                  <div key={item.category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between tabular-nums">
                      <span className={`font-semibold ${style.text}`}>{item.category}</span>
                      <span className="text-slate-300 font-mono">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${style.bar} transition-all duration-200`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Saved Flashcard Decks */}
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">Active Flashcard Decks</h3>
              <p className="text-xs text-slate-400">Decks distilled from your AI Coaching conversations</p>
            </div>
            <button
              onClick={() => onOpenFlashcards()}
              className="min-h-[42px] px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition"
            >
              Open Flashcard Studio
            </button>
          </div>

          {flashcardDecks.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
              <p className="text-xs text-slate-300">
                No flashcard decks created yet. Have an AI Coaching conversation and click &ldquo;Generate Flashcards from Chat&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {flashcardDecks.map((deck) => (
                <div
                  key={deck.id}
                  className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-white truncate">{deck.title}</h4>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {deck.category} • {deck.masteredCount}/{deck.cardCount} mastered
                    </p>
                  </div>
                  <button
                    onClick={() => onOpenFlashcards(deck.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 text-xs font-bold transition whitespace-nowrap"
                  >
                    Flip &amp; Study
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
