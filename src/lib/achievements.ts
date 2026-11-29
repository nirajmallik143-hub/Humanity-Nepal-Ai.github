import { AchievementId, FlashcardDeckItem, ProgressLogItem } from '../types/app';

export const ALLOWED_ACHIEVEMENT_IDS: AchievementId[] = [
  'first_step',
  'early_bird',
  'deep_focus',
  'daily_goal',
  'streak_3',
  'memory_master',
  'polymath',
  'emax_champion',
];

export interface AchievementEvaluationInput {
  progressLogs: ProgressLogItem[];
  totalSessions: number;
  currentStreak: number;
  bestStreak: number;
  emaxLevel: number;
  dailyGoalMinutes: number;
  dailyStudyMinutes: number;
  flashcardDecks: FlashcardDeckItem[];
  persistedIds?: AchievementId[];
}

export interface AchievementBadgeStatus {
  id: AchievementId;
  title: string;
  description: string;
  icon: string;
  accentGradient: string;
  borderClass: string;
  iconTextClass: string;
  unlocked: boolean;
  progressLabel: string;
  progressPct: number;
}

export function evaluateAchievements(
  input: AchievementEvaluationInput
): AchievementBadgeStatus[] {
  const persistedSet = new Set<AchievementId>(input.persistedIds || []);
  const sessionCount = Math.max(input.totalSessions, input.progressLogs.length);
  const peakStreak = Math.max(input.bestStreak, input.currentStreak);
  const safeGoal = Math.max(5, input.dailyGoalMinutes || 30);
  const masteredCards = input.flashcardDecks.reduce(
    (sum, deck) => sum + (deck.masteredCount || 0),
    0
  );

  const distinctCategories = new Set(input.progressLogs.map((l) => l.category)).size;
  const hasMorningStudy = input.progressLogs.some(
    (l) => typeof l.studyHour === 'number' && l.studyHour >= 5 && l.studyHour < 11
  );
  const hasPomodoro = input.progressLogs.some((l) => l.activityType === 'pomodoro');

  const sessionsByDate: Record<string, number> = {};
  for (const log of input.progressLogs) {
    sessionsByDate[log.dateKey] = (sessionsByDate[log.dateKey] || 0) + 1;
  }
  const maxDailySessions = Object.values(sessionsByDate).reduce(
    (max, count) => Math.max(max, count),
    0
  );

  const deepFocusUnlocked =
    persistedSet.has('deep_focus') ||
    hasPomodoro ||
    input.dailyStudyMinutes >= 45 ||
    maxDailySessions >= 3;

  const firstUnlocked = persistedSet.has('first_step') || sessionCount >= 1;
  const earlyBirdUnlocked = persistedSet.has('early_bird') || hasMorningStudy;
  const dailyGoalUnlocked =
    persistedSet.has('daily_goal') || input.dailyStudyMinutes >= safeGoal;
  const streakUnlocked = persistedSet.has('streak_3') || peakStreak >= 3;
  const memoryUnlocked = persistedSet.has('memory_master') || masteredCards >= 5;
  const polymathUnlocked = persistedSet.has('polymath') || distinctCategories >= 3;
  const emaxUnlocked = persistedSet.has('emax_champion') || input.emaxLevel >= 3;

  const deepFocusRatio = deepFocusUnlocked
    ? 100
    : Math.min(
        99,
        Math.max(
          Math.round((input.dailyStudyMinutes / 45) * 100),
          Math.round((maxDailySessions / 3) * 100)
        )
      );

  return [
    {
      id: 'first_step',
      title: 'First Spark',
      description: 'Complete your first coaching, quiz, or flashcard session',
      icon: 'fa-solid fa-seedling',
      accentGradient: 'from-cyan-500/25 to-sky-500/10',
      borderClass: 'border-cyan-400/45',
      iconTextClass: 'text-cyan-300',
      unlocked: firstUnlocked,
      progressLabel: firstUnlocked ? 'Unlocked' : `${sessionCount}/1 session`,
      progressPct: firstUnlocked ? 100 : 0,
    },
    {
      id: 'early_bird',
      title: 'Early Bird',
      description: 'Study during calm morning hours (5:00 AM – 11:00 AM)',
      icon: 'fa-solid fa-sun',
      accentGradient: 'from-amber-500/25 to-orange-500/10',
      borderClass: 'border-amber-400/45',
      iconTextClass: 'text-amber-300',
      unlocked: earlyBirdUnlocked,
      progressLabel: earlyBirdUnlocked ? 'Unlocked' : 'Morning session',
      progressPct: earlyBirdUnlocked ? 100 : 0,
    },
    {
      id: 'deep_focus',
      title: 'Deep Focus',
      description: 'Finish a 25m focus block, 45+ daily min, or 3 sessions in a day',
      icon: 'fa-solid fa-hourglass-half',
      accentGradient: 'from-emerald-500/25 to-teal-500/10',
      borderClass: 'border-emerald-400/45',
      iconTextClass: 'text-emerald-300',
      unlocked: deepFocusUnlocked,
      progressLabel: deepFocusUnlocked
        ? 'Unlocked'
        : `${Math.min(45, input.dailyStudyMinutes)}/45 min`,
      progressPct: deepFocusRatio,
    },
    {
      id: 'daily_goal',
      title: 'Goal Getter',
      description: 'Hit 100% of your Daily Study Goal target',
      icon: 'fa-solid fa-bullseye',
      accentGradient: 'from-sky-500/25 to-indigo-500/10',
      borderClass: 'border-sky-400/45',
      iconTextClass: 'text-sky-300',
      unlocked: dailyGoalUnlocked,
      progressLabel: dailyGoalUnlocked
        ? 'Unlocked'
        : `${Math.min(safeGoal, input.dailyStudyMinutes)}/${safeGoal} min`,
      progressPct: dailyGoalUnlocked
        ? 100
        : Math.min(99, Math.round((input.dailyStudyMinutes / safeGoal) * 100)),
    },
    {
      id: 'streak_3',
      title: 'Steady Flame',
      description: 'Show up and learn for 3 consecutive days',
      icon: 'fa-solid fa-fire',
      accentGradient: 'from-orange-500/25 to-rose-500/10',
      borderClass: 'border-orange-400/45',
      iconTextClass: 'text-orange-300',
      unlocked: streakUnlocked,
      progressLabel: streakUnlocked ? 'Unlocked' : `${Math.min(3, peakStreak)}/3 days`,
      progressPct: streakUnlocked ? 100 : Math.min(99, Math.round((peakStreak / 3) * 100)),
    },
    {
      id: 'memory_master',
      title: 'Memory Master',
      description: 'Master 5 or more flashcards across your decks',
      icon: 'fa-solid fa-layer-group',
      accentGradient: 'from-purple-500/25 to-fuchsia-500/10',
      borderClass: 'border-purple-400/45',
      iconTextClass: 'text-purple-300',
      unlocked: memoryUnlocked,
      progressLabel: memoryUnlocked ? 'Unlocked' : `${Math.min(5, masteredCards)}/5 cards`,
      progressPct: memoryUnlocked
        ? 100
        : Math.min(99, Math.round((masteredCards / 5) * 100)),
    },
    {
      id: 'polymath',
      title: 'Curious Explorer',
      description: 'Explore 3 or more distinct study subject categories',
      icon: 'fa-solid fa-compass',
      accentGradient: 'from-pink-500/25 to-rose-500/10',
      borderClass: 'border-pink-400/45',
      iconTextClass: 'text-pink-300',
      unlocked: polymathUnlocked,
      progressLabel: polymathUnlocked
        ? 'Unlocked'
        : `${Math.min(3, distinctCategories)}/3 topics`,
      progressPct: polymathUnlocked
        ? 100
        : Math.min(99, Math.round((distinctCategories / 3) * 100)),
    },
    {
      id: 'emax_champion',
      title: 'EMAX Rising Star',
      description: 'Reach EMAX Mastery Level 3 through steady practice',
      icon: 'fa-solid fa-trophy',
      accentGradient: 'from-yellow-500/25 to-amber-500/10',
      borderClass: 'border-yellow-400/45',
      iconTextClass: 'text-yellow-300',
      unlocked: emaxUnlocked,
      progressLabel: emaxUnlocked ? 'Unlocked' : `LVL ${input.emaxLevel}/3`,
      progressPct: emaxUnlocked
        ? 100
        : Math.min(99, Math.round((input.emaxLevel / 3) * 100)),
    },
  ];
}
