export type StudyCategory =
  | 'Quantum Physics'
  | 'Mathematics'
  | 'Science'
  | 'Computer Science'
  | 'General';

export type ActivityType = 'coaching' | 'emax' | 'flashcards' | 'pomodoro';

export type AchievementId =
  | 'first_step'
  | 'early_bird'
  | 'deep_focus'
  | 'daily_goal'
  | 'streak_3'
  | 'memory_master'
  | 'polymath'
  | 'emax_champion';

export type MentorPacingMode = 'simple' | 'step_by_step' | 'eli12' | 'exam_ready';

export interface RetryCoachingPayload {
  prompt: string;
  image?: {
    data: string;
    mimeType: string;
    name: string;
  } | null;
  pacingMode: MentorPacingMode;
}

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  image?: string;
  fileInfo?: string;
  timestamp: string;
  isError?: boolean;
  retryPayload?: RetryCoachingPayload;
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
  studyHour?: number;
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
  dailyGoalMinutes?: number;
  dailyStudyMinutes?: number;
  dailyGoalDateKey?: string;
  unlockedAchievements?: AchievementId[];
}

export type TeachLearnExchangeMode = 'teach_student' | 'learn_from_student';

export interface TeachLearnPostItem {
  id: string;
  authorUid: string;
  authorName: string;
  exchangeMode: TeachLearnExchangeMode;
  category: StudyCategory;
  board: string;
  title: string;
  content: string;
  keyTakeaway?: string;
  endorsementCount: number;
  isPublic: boolean;
  createdAtMs: number;
}

export type TalentArea =
  | 'Coding & AI'
  | 'Quantum & Physics'
  | 'Mathematics'
  | 'Science & Engineering'
  | 'Creative Innovation';

export type MallikSupportTier =
  | 'Mallik Group Full Learning & Tech Licence'
  | 'Hardware / Study Resource Grant'
  | '1-on-1 Mentorship & Exam Sponsorship';

export type LicenceRequestStatus =
  | 'pending_owner_confirmation'
  | 'approved'
  | 'declined';

export interface TalentLicenceRequestItem {
  id: string;
  applicantUid: string;
  studentName: string;
  regionOrSchool: string;
  talentArea: TalentArea;
  talentProof: string;
  resourceBarrier: string;
  supportTier: MallikSupportTier;
  nominatedBy?: string;
  status: LicenceRequestStatus;
  ownerConfirmed: boolean;
  approvedByEmail: string;
  ownerConfirmationNote?: string;
  licenceCode: string;
  createdAtMs: number;
}

