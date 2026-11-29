export type StudyCategory =
  | 'Quantum Physics'
  | 'Mathematics'
  | 'Science'
  | 'Computer Science'
  | 'General';

export type ActivityType = 'coaching' | 'emax' | 'flashcards' | 'pomodoro';

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  image?: string;
  fileInfo?: string;
  timestamp: string;
}

export interface GroupMessage {
  id: string;
  author: string;
  badge?: string;
  text: string;
  isSelf: boolean;
  isVoice?: boolean;
  voiceDuration?: string;
  timestamp: string;
}

export interface VideoItem {
  id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  videoUrl: string;
  views: number;
  duration: string;
  thumbnail: string;
  isOfficial?: boolean;
}

export interface StudyAlarm {
  id: string;
  time: string;
  note: string;
  active: boolean;
}

export interface ProgressLogItem {
  id: string;
  dateKey: string; // YYYY-MM-DD
  category: StudyCategory;
  activityType: ActivityType;
  pointsEarned: number;
  emaxLevelSnapshot: number;
  cumulativeScoreSnapshot: number;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
  mastered: boolean;
}

export interface FlashcardDeckItem {
  id: string;
  title: string;
  category: StudyCategory;
  board: string;
  cardCount: number;
  masteredCount: number;
  cards: FlashcardItem[];
  createdAtLabel: string;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  personId?: string;
  board: string;
  language: string;
  currentStreak: number;
  bestStreak: number;
  lastStudyDate: string;
  emaxLevel: number;
  emaxScore: number;
  totalSessions: number;
}
