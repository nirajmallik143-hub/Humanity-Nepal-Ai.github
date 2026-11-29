import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AchievementId,
  FlashcardDeckItem,
  ProgressLogItem,
  StudyCategory,
} from '../types/app';
import { evaluateAchievements } from '../lib/achievements';

interface ProgressDashboardProps {
  currentStreak: number;
  bestStreak: number;
  emaxLevel: number;
  emaxScore: number;
  totalSessions: number;
  progressLogs: ProgressLogItem[];
  flashcardDecks: FlashcardDeckItem[];
  onOpenFlashcards: (deckId?: string) => void;
  pendingLevelUp?: { from: number; to: number } | null;
  onConsumeLevelUp?: () => void;
  dailyGoalMinutes: number;
  dailyStudyMinutes: number;
  onUpdateDailyGoal: (targetMinutes: number) => void;
  onLogStudyMinutes: (addedMinutes: number) => void;
  unlockedAchievements?: AchievementId[];
}

const CONFETTI_COLORS = [
  '#00D4FF',
  '#34D399',
  '#FBBF24',
  '#818CF8',
  '#F472B6',
  '#38BDF8',
];

const CONFETTI_PIECES = Array.from({ length: 56 }, (_, idx) => {
  const spread = ((idx * 37) % 100) - 50; // -50vw to +50vw
  const startX = 50 + (((idx * 23) % 44) - 22); // 28vw to 72vw
  const delay = ((idx * 13) % 18) * 0.025;
  const duration = 2.1 + ((idx * 17) % 14) * 0.1;
  const fallY = 65 + ((idx * 19) % 35); // 65vh to 100vh
  const spin = ((idx % 2 === 0 ? 1 : -1) * (240 + ((idx * 53) % 420)));
  const isRibbon = idx % 3 === 0;
  const isCircle = idx % 5 === 0;
  return {
    id: idx,
    startX,
    driftX: spread * 0.85,
    fallY,
    delay,
    duration,
    spin,
    color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
    width: isRibbon ? 12 : isCircle ? 8 : 9,
    height: isRibbon ? 5 : isCircle ? 8 : 9,
    borderRadius: isCircle ? '9999px' : '2px',
  };
});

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
  totalSessions,
  progressLogs,
  flashcardDecks,
  onOpenFlashcards,
  pendingLevelUp,
  onConsumeLevelUp,
  dailyGoalMinutes,
  dailyStudyMinutes,
  onUpdateDailyGoal,
  onLogStudyMinutes,
  unlockedAchievements = [],
}) => {
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [celebratedLevel, setCelebratedLevel] = useState<{ from: number; to: number } | null>(null);
  const prevLevelRef = useRef(emaxLevel);
  const [customTargetInput, setCustomTargetInput] = useState<string>(String(dailyGoalMinutes));
  const [customLogInput, setCustomLogInput] = useState<string>('10');

  useEffect(() => {
    setCustomTargetInput(String(dailyGoalMinutes));
  }, [dailyGoalMinutes]);

  useEffect(() => {
    if (pendingLevelUp && pendingLevelUp.to > pendingLevelUp.from) {
      setCelebratedLevel(pendingLevelUp);
      setConfettiBurstKey((k) => k + 1);
      prevLevelRef.current = emaxLevel;
      onConsumeLevelUp?.();
      return;
    }

    if (emaxLevel > prevLevelRef.current) {
      setCelebratedLevel({ from: prevLevelRef.current, to: emaxLevel });
      setConfettiBurstKey((k) => k + 1);
    }
    prevLevelRef.current = emaxLevel;
  }, [emaxLevel, pendingLevelUp, onConsumeLevelUp]);

  useEffect(() => {
    if (confettiBurstKey === 0) return;
    const timer = window.setTimeout(() => {
      setConfettiBurstKey(0);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [confettiBurstKey]);

  useEffect(() => {
    if (!celebratedLevel) return;
    const timer = window.setTimeout(() => {
      setCelebratedLevel(null);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [celebratedLevel]);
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

  const achievements = useMemo(
    () =>
      evaluateAchievements({
        progressLogs,
        totalSessions,
        currentStreak,
        bestStreak,
        emaxLevel,
        dailyGoalMinutes,
        dailyStudyMinutes,
        flashcardDecks,
        persistedIds: unlockedAchievements,
      }),
    [
      bestStreak,
      currentStreak,
      dailyGoalMinutes,
      dailyStudyMinutes,
      emaxLevel,
      flashcardDecks,
      progressLogs,
      totalSessions,
      unlockedAchievements,
    ]
  );

  const unlockedAchievementCount = useMemo(
    () => achievements.filter((item) => item.unlocked).length,
    [achievements]
  );

  return (
    <section className="mt-4 space-y-5 relative">
      {/* Celebratory Confetti Shower on EMAX Level Up */}
      <AnimatePresence>
        {confettiBurstKey > 0 && (
          <div
            key={`confetti-${confettiBurstKey}`}
            aria-hidden="true"
            className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
          >
            {CONFETTI_PIECES.map((piece) => (
              <motion.span
                key={piece.id}
                initial={{
                  opacity: 1,
                  x: `${piece.startX}vw`,
                  y: '-8vh',
                  scale: 0.5,
                  rotate: 0,
                  rotateX: 0,
                  rotateY: 0,
                }}
                animate={{
                  opacity: [1, 1, 0.9, 0],
                  x: `${piece.startX + piece.driftX}vw`,
                  y: `${piece.fallY}vh`,
                  scale: [0.7, 1.15, 1, 0.85],
                  rotate: piece.spin,
                  rotateX: piece.spin * 0.7,
                  rotateY: piece.spin * 0.5,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: piece.duration,
                  delay: piece.delay,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: `${piece.width}px`,
                  height: `${piece.height}px`,
                  backgroundColor: piece.color,
                  borderRadius: piece.borderRadius,
                  boxShadow: `0 0 8px ${piece.color}66`,
                }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Level-Up Celebration Banner */}
      <AnimatePresence>
        {celebratedLevel && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="glass-card rounded-2xl p-4 border border-emerald-400/50 bg-emerald-950/40 flex items-center justify-between gap-4 shadow-lg shadow-emerald-500/15"
            role="status"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 text-lg">
                <i className="fa-solid fa-trophy" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-white">
                  EMAX Level Up! Level {celebratedLevel.from} &rarr; Level {celebratedLevel.to}
                </p>
                <p className="text-xs text-emerald-200/90">
                  Outstanding momentum across your study sessions — keep building your streak!
                </p>
              </div>
            </div>
            <button
              onClick={() => setCelebratedLevel(null)}
              className="text-xs text-emerald-200 hover:text-white px-2.5 py-1.5 rounded-lg bg-emerald-500/20"
              aria-label="Dismiss celebration"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Calm, Burnout-Free Mentor Reflection Strip */}
      <div className="glass-card rounded-2xl p-4 border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 flex-shrink-0">
            <i className="fa-solid fa-seedling" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-white">
              {progressLogs.length === 0
                ? 'Welcome to your learning journal — every question you ask is a step forward.'
                : currentStreak >= 3
                ? `Steady momentum across ${currentStreak} days — consistency beats cramming every time.`
                : 'Take learning at your own pace. Resting or returning after a break is part of real mastery.'}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Focus on curiosity, clarity, and confidence gained — no pressure, no rush.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl whitespace-nowrap self-start sm:self-center">
          Confidence Builder
        </span>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4 border border-cyan-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Daily Momentum
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-cyan-300">{currentStreak}</span>
            <span className="text-xs text-slate-400">days (peak {bestStreak})</span>
          </div>
        </div>

        <motion.div
          animate={
            celebratedLevel
              ? { scale: [1, 1.03, 1], borderColor: ['rgba(52,211,153,0.35)', 'rgba(52,211,153,0.9)', 'rgba(52,211,153,0.35)'] }
              : {}
          }
          transition={{ duration: 1.2, repeat: celebratedLevel ? 2 : 0 }}
          className={`glass-card rounded-2xl p-4 border ${
            celebratedLevel ? 'border-emerald-400 shadow-lg shadow-emerald-500/20' : 'border-emerald-500/20'
          }`}
        >
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            EMAX Mastery
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-emerald-300">LVL {emaxLevel}</span>
            <span className="text-xs text-slate-400">{emaxScore} pts</span>
          </div>
        </motion.div>

        <div className="glass-card rounded-2xl p-4 border border-indigo-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Topics Explored
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-indigo-300">{progressLogs.length}</span>
            <span className="text-xs text-slate-400">sessions</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-purple-500/20">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Memory Wins
          </span>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-purple-300">{totalCardsMastered}</span>
            <span className="text-xs text-slate-400">across {flashcardDecks.length} decks</span>
          </div>
        </div>
      </div>

      {/* Daily Study Goals */}
      {(() => {
        const safeTarget = Math.max(5, dailyGoalMinutes || 30);
        const rawPct = Math.round((dailyStudyMinutes / safeTarget) * 100);
        const barPct = Math.min(100, Math.max(0, rawPct));
        const remaining = Math.max(0, safeTarget - dailyStudyMinutes);
        const goalReached = dailyStudyMinutes >= safeTarget;

        return (
          <div className="glass-card rounded-3xl p-5 md:p-6 border border-cyan-500/20 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-bullseye text-cyan-400" />
                  <span>Daily Study Goals</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {goalReached
                    ? 'Daily study goal reached! Celebrate your focus and take a restful break anytime.'
                    : `${remaining} min left to reach today's gentle target — coaching, quizzes, flashcards, and focus timers all count.`}
                </p>
              </div>
              <div className="flex items-center gap-2 tabular-nums self-start sm:self-center">
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                    goalReached
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-cyan-300'
                  }`}
                >
                  {dailyStudyMinutes} / {safeTarget} min ({rawPct}%)
                </span>
              </div>
            </div>

            {/* Small Progress Bar */}
            <div className="space-y-1.5">
              <div
                className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800"
                role="progressbar"
                aria-valuenow={barPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Daily study goal progress"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    goalReached
                      ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                      : 'bg-gradient-to-r from-cyan-500 to-indigo-400'
                  }`}
                  style={{ width: `${barPct}%` }}
                />
              </div>
            </div>

            {/* Target & Time Logging Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Set Daily Target */}
              <div className="bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 space-y-2.5">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Set Daily Target (min)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[15, 30, 45, 60, 90].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onUpdateDailyGoal(preset)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition tabular-nums ${
                        safeTarget === preset
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = parseInt(customTargetInput, 10);
                    if (!Number.isNaN(parsed)) {
                      onUpdateDailyGoal(Math.min(480, Math.max(5, parsed)));
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="number"
                    min={5}
                    max={480}
                    value={customTargetInput}
                    onChange={(e) => setCustomTargetInput(e.target.value)}
                    aria-label="Custom daily study target in minutes"
                    className="min-w-0 flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:border-cyan-400 outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap transition"
                  >
                    Save Target
                  </button>
                </form>
              </div>

              {/* Log Study Time */}
              <div className="bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 space-y-2.5">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Track Today&apos;s Study Time
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 15, 25].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onLogStudyMinutes(mins)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-semibold transition tabular-nums"
                    >
                      +{mins} min
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = parseInt(customLogInput, 10);
                    if (!Number.isNaN(parsed) && parsed > 0) {
                      onLogStudyMinutes(Math.min(240, parsed));
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={customLogInput}
                    onChange={(e) => setCustomLogInput(e.target.value)}
                    aria-label="Minutes studied to log"
                    className="min-w-0 flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap transition"
                  >
                    Log Time
                  </button>
                </form>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Achievements */}
      <div className="glass-card rounded-3xl p-5 md:p-6 border border-amber-500/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-award text-amber-400" />
              <span>Achievements</span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Earn milestone badges for morning study, deep focus sessions, steady streaks, and curiosity.
            </p>
          </div>
          <span className="px-3 py-1 rounded-xl text-xs font-bold border bg-amber-500/15 border-amber-400/40 text-amber-200 tabular-nums self-start sm:self-center">
            {unlockedAchievementCount} / {achievements.length} Badges Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {achievements.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl p-3.5 border transition ${
                badge.unlocked
                  ? `bg-gradient-to-br ${badge.accentGradient} ${badge.borderClass} shadow-md shadow-slate-950/50`
                  : 'bg-slate-950/65 border-slate-800/90 opacity-80'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex-shrink-0 flex items-center justify-center border text-base ${
                    badge.unlocked
                      ? `bg-slate-950/80 ${badge.borderClass} ${badge.iconTextClass}`
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}
                  aria-hidden="true"
                >
                  <i className={badge.icon} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <h4
                      className={`text-xs sm:text-sm font-bold truncate ${
                        badge.unlocked ? 'text-white' : 'text-slate-300'
                      }`}
                    >
                      {badge.title}
                    </h4>
                    {badge.unlocked ? (
                      <span
                        className="text-emerald-300 text-xs flex-shrink-0"
                        title="Achievement unlocked"
                      >
                        <i className="fa-solid fa-circle-check" />
                      </span>
                    ) : (
                      <span
                        className="text-slate-500 text-[11px] flex-shrink-0"
                        title="In progress"
                      >
                        <i className="fa-solid fa-lock" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300/90 leading-snug mt-0.5">
                    {badge.description}
                  </p>
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                      <span className={badge.unlocked ? badge.iconTextClass : 'text-slate-400'}>
                        {badge.progressLabel}
                      </span>
                      <span className="text-slate-400">{badge.progressPct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-900/90 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          badge.unlocked ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                        style={{ width: `${badge.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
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
