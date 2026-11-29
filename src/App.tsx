/**
 * @license
 * SPDX-License-Identifier: MIT
 * Sikshya Global AI | Mallik Group 7G Quantum Architecture
 * Free Universal Education AI powered by Google Gemini under MIT License
 * Engineered by Niraj Mallik (nirajmallik143@gmail.com | +971502297451)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  handleFirestoreError,
} from './lib/firebase';
import { usePWAInstall } from './usePWAInstall';
import { getTranslation, keyboardsData } from './translations';
import {
  AchievementId,
  ActivityType,
  ChatMessage,
  FlashcardDeckItem,
  GroupMessage,
  MallikSupportTier,
  MentorPacingMode,
  ProgressLogItem,
  RetryCoachingPayload,
  StudyAlarm,
  StudyCategory,
  TalentArea,
  TalentLicenceRequestItem,
  TeachLearnExchangeMode,
  TeachLearnPostItem,
  VideoItem,
} from './types/app';
import { ALLOWED_ACHIEVEMENT_IDS, evaluateAchievements } from './lib/achievements';
import { compressImageFile, safeFetchJson } from './lib/safeFetchJson';
import { FormattedMessageText } from './components/FormattedMessageText';
import { QuantumGameArena } from './components/QuantumGameArena';
import { ProgressDashboard } from './components/ProgressDashboard';
import { FlashcardStudio } from './components/FlashcardStudio';
import { GlobalLearningMap } from './components/GlobalLearningMap';
import { CreativeMediaStudio } from './components/CreativeMediaStudio';
import { Background3DView } from './components/Background3DView';
import { TeachLearnLicenceHub } from './components/TeachLearnLicenceHub';

import learningHubThumb from './assets/images/learning_hub_thumb_1795973868987.jpg';
import seismicThumb from './assets/images/seismic_resilience_thumb_1795973868996.jpg';

const PACING_OPTIONS: Array<{ id: MentorPacingMode; label: string }> = [
  { id: 'simple', label: 'Explain simply' },
  { id: 'step_by_step', label: 'Step-by-step' },
  { id: 'eli12', label: "Like I'm 12" },
  { id: 'exam_ready', label: 'Exam-ready' },
];

type ActiveTab =
  | 'coaching'
  | 'progress'
  | 'teachlearn'
  | 'emax'
  | 'studio'
  | 'hubs'
  | 'videos'
  | 'alarm'
  | 'group'
  | 'mission'
  | 'bank';

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function classifyStudyCategory(text: string): StudyCategory {
  const lower = text.toLowerCase();
  if (
    lower.includes('quantum') ||
    lower.includes('qubit') ||
    lower.includes('planck') ||
    lower.includes('broglie') ||
    lower.includes('schr') ||
    lower.includes('photon') ||
    lower.includes('physics')
  ) {
    return 'Quantum Physics';
  }
  if (
    lower.includes('math') ||
    lower.includes('quadratic') ||
    lower.includes('calculus') ||
    lower.includes('integral') ||
    lower.includes('algebra') ||
    lower.includes('matrix') ||
    lower.includes('geometry')
  ) {
    return 'Mathematics';
  }
  if (
    lower.includes('photosynthesis') ||
    lower.includes('biology') ||
    lower.includes('chemistry') ||
    lower.includes('cell') ||
    lower.includes('molecule') ||
    lower.includes('atom')
  ) {
    return 'Science';
  }
  if (
    lower.includes('code') ||
    lower.includes('algorithm') ||
    lower.includes('python') ||
    lower.includes('typescript') ||
    lower.includes('computer') ||
    lower.includes('database')
  ) {
    return 'Computer Science';
  }
  return 'General';
}

const VALID_BOARDS = ['cdc', 'neb', 'cambridge', 'ib', 'cbse'];

export default function App() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Google Maps Quota Banner State
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Firebase Auth State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // App & Language State
  const [board, setBoard] = useState<string>('cdc');
  const [language, setLanguage] = useState<string>('en');
  const t = getTranslation(language);

  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState<ActiveTab>('coaching');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Virtual Keyboard, 3D Backdrop & Toast
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [immersive3DPeek, setImmersive3DPeek] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Progress, Streak, EMAX & Flashcards State
  const [currentStreak, setCurrentStreak] = useState<number>(1);
  const [bestStreak, setBestStreak] = useState<number>(1);
  const [lastStudyDate, setLastStudyDate] = useState<string>(getTodayDateKey());
  const [emaxLevel, setEmaxLevel] = useState<number>(1);
  const [emaxScore, setEmaxScore] = useState<number>(0);
  const [totalSessions, setTotalSessions] = useState<number>(0);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(30);
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState<number>(0);
  const [dailyGoalDateKey, setDailyGoalDateKey] = useState<string>(getTodayDateKey());
  const [unlockedAchievements, setUnlockedAchievements] = useState<AchievementId[]>([]);
  const [progressLogs, setProgressLogs] = useState<ProgressLogItem[]>([]);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeckItem[]>([]);
  const [flashcardStudioOpen, setFlashcardStudioOpen] = useState(false);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [pendingLevelUp, setPendingLevelUp] = useState<{ from: number; to: number } | null>(null);
  const profileHydratedRef = useRef(false);
  const prevKnownEmaxLevelRef = useRef(1);
  const lastSyncedAchievementsRef = useRef<string>('');
  const achievementsToastArmedRef = useRef(false);

  // Saved Map Hubs
  const [savedHubs, setSavedHubs] = useState<
    Array<{ id: string; hubName: string; region: string; lat: number; lng: number }>
  >([]);

  // AI Coaching Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: t.welcome,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [pacingMode, setPacingMode] = useState<MentorPacingMode>('step_by_step');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    data: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [voiceConvActive, setVoiceConvActive] = useState(false);
  const [micTranscribing, setMicTranscribing] = useState(false);
  const chatRecorderRef = useRef<MediaRecorder | null>(null);

  // Video Hub State
  const [defaultVideos] = useState<VideoItem[]>([
    {
      id: 'official-v1',
      title: 'Mastering Life, Quantum Physics & Online Skills for World Students',
      author: 'Niraj Mallik (Founder & Host)',
      category: 'STEM Education • Open Knowledge',
      description:
        'Host Niraj Mallik guides students on mastering foundational physics formulas and building open-source digital skills.',
      videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      views: 14280,
      duration: '05:00 • HD',
      thumbnail: learningHubThumb,
      isOfficial: true,
    },
    {
      id: 'official-v2',
      title: 'Himalayan Earthquake Structural Resilience & Engineering',
      author: 'Mallik Group Engineering Cell',
      category: 'Civil Engineering • Campus Safety',
      description:
        'Engineering study of base-isolation structural dampers and seismic-safe school design across the Himalayan region.',
      videoUrl: 'https://www.w3schools.com/html/movie.mp4',
      views: 9420,
      duration: '06:12 • HD',
      thumbnail: seismicThumb,
      isOfficial: true,
    },
  ]);
  const [cloudVideos, setCloudVideos] = useState<VideoItem[]>([]);
  const [activeVideoModal, setActiveVideoModal] = useState<VideoItem | null>(null);
  const [uploadVideoModalOpen, setUploadVideoModalOpen] = useState(false);
  const [upAuthor, setUpAuthor] = useState('');
  const [upTitle, setUpTitle] = useState('');
  const [upFile, setUpFile] = useState<File | null>(null);

  // Study Alarm & Pomodoro State
  const [alarms, setAlarms] = useState<StudyAlarm[]>([]);
  const [newAlarmTime, setNewAlarmTime] = useState('');
  const [newAlarmNote, setNewAlarmNote] = useState('');
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);

  // Peer Discussion Group State
  const [seedGroupMessages] = useState<GroupMessage[]>([
    {
      id: 'g1',
      author: 'Aayush Sharma (Nepal CDC Moderator)',
      badge: 'Moderator',
      text: t.groupWelcomeMsg,
      isSelf: false,
      timestamp: '10:00 AM',
    },
    {
      id: 'g2',
      author: 'Priya Patel (Cambridge IGCSE)',
      badge: 'Science Lead',
      text: 'I just worked through the de Broglie wavelength derivation for a relativistic electron. Happy to walk through the steps!',
      isSelf: false,
      timestamp: '10:04 AM',
    },
  ]);
  const [cloudGroupMessages, setCloudGroupMessages] = useState<GroupMessage[]>([]);
  const [groupInput, setGroupInput] = useState('');

  // Mutual Teach & Learn + Mallik Group Talent Licences
  const [teachLearnPosts, setTeachLearnPosts] = useState<TeachLearnPostItem[]>([]);
  const [talentRequests, setTalentRequests] = useState<TalentLicenceRequestItem[]>([]);

  // PWA Install Modal
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // Refs
  const coachingFileInputRef = useRef<HTMLInputElement>(null);
  const coachingCameraInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const groupBottomRef = useRef<HTMLDivElement>(null);
  const speechRecognitionRef = useRef<any>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3800);
  }, []);

  // Listen for Google Maps Platform quota exceedance events
  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Firebase Auth listener & initial profile bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const safeBoard = VALID_BOARDS.includes(board) ? board : 'cdc';
            const today = getTodayDateKey();
            await setDoc(userRef, {
              uid: user.uid,
              displayName: (user.displayName || 'Global Learner').slice(0, 80),
              board: safeBoard,
              language: language.slice(0, 10),
              currentStreak: 1,
              bestStreak: 1,
              lastStudyDate: today,
              emaxLevel: 1,
              emaxScore: 0,
              totalSessions: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    });
    return () => unsubscribe();
  }, [board, language]);

  // Firestore Real-time Subscriptions (only active when signed in & auth ready)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const incomingLevel = Number(d.emaxLevel ?? 1);
          if (!profileHydratedRef.current) {
            profileHydratedRef.current = true;
            prevKnownEmaxLevelRef.current = incomingLevel;
          } else if (incomingLevel > prevKnownEmaxLevelRef.current) {
            setPendingLevelUp({ from: prevKnownEmaxLevelRef.current, to: incomingLevel });
            prevKnownEmaxLevelRef.current = incomingLevel;
          } else {
            prevKnownEmaxLevelRef.current = incomingLevel;
          }
          const today = getTodayDateKey();
          const savedGoalDate = typeof d.dailyGoalDateKey === 'string' ? d.dailyGoalDateKey : today;
          setCurrentStreak(Number(d.currentStreak ?? 1));
          setBestStreak(Number(d.bestStreak ?? 1));
          setLastStudyDate(String(d.lastStudyDate || today));
          setEmaxLevel(incomingLevel);
          setEmaxScore(Number(d.emaxScore ?? 0));
          setTotalSessions(Number(d.totalSessions ?? 0));
          setDailyGoalMinutes(Math.min(480, Math.max(5, Number(d.dailyGoalMinutes ?? 30))));
          setDailyGoalDateKey(today);
          setDailyStudyMinutes(
            savedGoalDate === today ? Math.min(1440, Math.max(0, Number(d.dailyStudyMinutes ?? 0))) : 0
          );
          const rawAchievements = Array.isArray(d.unlockedAchievements)
            ? (d.unlockedAchievements as AchievementId[]).filter((id) =>
                ALLOWED_ACHIEVEMENT_IDS.includes(id)
              )
            : [];
          lastSyncedAchievementsRef.current = [...rawAchievements].sort().join(',');
          setUnlockedAchievements(rawAchievements);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const logsQuery = query(
      collection(db, 'users', uid, 'progressLogs'),
      where('uid', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const rows: ProgressLogItem[] = snap.docs.map((d) => {
          const data = d.data();
          const createdAtObj = data.createdAt as { toDate?: () => Date } | undefined;
          const createdDate =
            typeof createdAtObj?.toDate === 'function' ? createdAtObj.toDate() : null;
          return {
            id: d.id,
            dateKey: String(data.dateKey),
            category: (data.category as StudyCategory) || 'General',
            activityType: (data.activityType as ActivityType) || 'coaching',
            pointsEarned: Number(data.pointsEarned ?? 0),
            emaxLevelSnapshot: Number(data.emaxLevelSnapshot ?? 1),
            cumulativeScoreSnapshot: Number(data.cumulativeScoreSnapshot ?? 0),
            studyHour: createdDate ? createdDate.getHours() : undefined,
          };
        });
        setProgressLogs(rows);
        achievementsToastArmedRef.current = true;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/progressLogs`)
    );

    const decksQuery = query(
      collection(db, 'users', uid, 'flashcardDecks'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubDecks = onSnapshot(
      decksQuery,
      (snap) => {
        const rows: FlashcardDeckItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title),
            category: (data.category as StudyCategory) || 'General',
            board: String(data.board || 'cdc'),
            cardCount: Number(data.cardCount ?? 1),
            masteredCount: Number(data.masteredCount ?? 0),
            cards: Array.isArray(data.cards) ? data.cards : [],
            createdAtLabel: '',
          };
        });
        setFlashcardDecks(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/flashcardDecks`)
    );

    const alarmsQuery = query(
      collection(db, 'users', uid, 'studyAlarms'),
      where('uid', '==', uid),
      limit(25)
    );
    const unsubAlarms = onSnapshot(
      alarmsQuery,
      (snap) => {
        const rows: StudyAlarm[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            time: String(data.time),
            note: String(data.note),
            active: Boolean(data.active),
          };
        });
        setAlarms(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/studyAlarms`)
    );

    const hubsQuery = query(
      collection(db, 'users', uid, 'savedHubs'),
      where('uid', '==', uid),
      limit(25)
    );
    const unsubHubs = onSnapshot(
      hubsQuery,
      (snap) => {
        setSavedHubs(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              hubName: String(data.hubName),
              region: String(data.region),
              lat: Number(data.lat),
              lng: Number(data.lng),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedHubs`)
    );

    const videosQuery = query(
      collection(db, 'communityVideos'),
      where('isPublic', '==', true),
      limit(25)
    );
    const unsubVideos = onSnapshot(
      videosQuery,
      (snap) => {
        setCloudVideos(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title),
              author: String(data.authorName),
              category: String(data.category),
              description: String(data.description),
              videoUrl: String(data.videoUrl),
              views: Number(data.views ?? 1),
              duration: String(data.duration),
              thumbnail: learningHubThumb,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'communityVideos')
    );

    const groupQuery = query(
      collection(db, 'groupMessages'),
      where('roomId', '==', 'global-stem'),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const unsubGroup = onSnapshot(
      groupQuery,
      (snap) => {
        setCloudGroupMessages(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              author: String(data.authorName),
              badge: data.badge ? String(data.badge) : undefined,
              text: String(data.text),
              isSelf: data.authorUid === uid,
              isVoice: Boolean(data.isVoice),
              voiceDuration: data.voiceDuration ? String(data.voiceDuration) : undefined,
              timestamp: 'Synced',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'groupMessages')
    );

    const teachLearnQuery = query(
      collection(db, 'teachLearnPosts'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsubTeachLearn = onSnapshot(
      teachLearnQuery,
      (snap) => {
        const rows: TeachLearnPostItem[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            authorUid: String(data.authorUid || ''),
            authorName: String(data.authorName || 'Learner'),
            exchangeMode:
              data.exchangeMode === 'learn_from_student' ? 'learn_from_student' : 'teach_student',
            category: (data.category as StudyCategory) || 'General',
            board: String(data.board || 'cdc'),
            title: String(data.title || ''),
            content: String(data.content || ''),
            keyTakeaway: data.keyTakeaway ? String(data.keyTakeaway) : undefined,
            endorsementCount: Number(data.endorsementCount ?? 0),
            isPublic: Boolean(data.isPublic),
            createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
          };
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setTeachLearnPosts(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teachLearnPosts')
    );

    const isOwnerAdminUser =
      firebaseUser.email?.toLowerCase() === 'nirajmallik143@gmail.com' &&
      firebaseUser.emailVerified;
    const talentRequestsQuery = isOwnerAdminUser
      ? query(collection(db, 'talentLicenceRequests'), limit(50))
      : query(
          collection(db, 'talentLicenceRequests'),
          where('applicantUid', '==', uid),
          limit(30)
        );
    const unsubTalentRequests = onSnapshot(
      talentRequestsQuery,
      (snap) => {
        const rows: TalentLicenceRequestItem[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            applicantUid: String(data.applicantUid || ''),
            studentName: String(data.studentName || ''),
            regionOrSchool: String(data.regionOrSchool || ''),
            talentArea: (data.talentArea as TalentArea) || 'Coding & AI',
            talentProof: String(data.talentProof || ''),
            resourceBarrier: String(data.resourceBarrier || ''),
            supportTier:
              (data.supportTier as MallikSupportTier) ||
              'Mallik Group Full Learning & Tech Licence',
            nominatedBy: data.nominatedBy ? String(data.nominatedBy) : undefined,
            status:
              data.status === 'approved' || data.status === 'declined'
                ? data.status
                : 'pending_owner_confirmation',
            ownerConfirmed: Boolean(data.ownerConfirmed),
            approvedByEmail: String(data.approvedByEmail || ''),
            ownerConfirmationNote: data.ownerConfirmationNote
              ? String(data.ownerConfirmationNote)
              : undefined,
            licenceCode: String(data.licenceCode || ''),
            createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
          };
        });
        rows.sort((a, b) => {
          if (a.status === 'pending_owner_confirmation' && b.status !== 'pending_owner_confirmation') {
            return -1;
          }
          if (b.status === 'pending_owner_confirmation' && a.status !== 'pending_owner_confirmation') {
            return 1;
          }
          return b.createdAtMs - a.createdAtMs;
        });
        setTalentRequests(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'talentLicenceRequests')
    );

    return () => {
      unsubProfile();
      unsubLogs();
      unsubDecks();
      unsubAlarms();
      unsubHubs();
      unsubVideos();
      unsubGroup();
      unsubTeachLearn();
      unsubTalentRequests();
    };
  }, [authReady, firebaseUser]);

  // Helper: Record Study Progress (persists to Firestore if signed in, else updates local state)
  const recordStudyProgress = useCallback(
    async (points: number, category: StudyCategory, activityType: ActivityType) => {
      const today = getTodayDateKey();
      const yesterday = getYesterdayDateKey();
      const nextScore = emaxScore + points;
      const nextLevel = Math.max(1, 1 + Math.floor(nextScore / 150));
      let nextStreak = currentStreak;
      if (lastStudyDate === yesterday) {
        nextStreak = currentStreak + 1;
      } else if (lastStudyDate !== today) {
        nextStreak = 1;
      }
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const nextSessions = totalSessions + 1;
      const minutesCredit =
        activityType === 'pomodoro' ? 25 : activityType === 'flashcards' ? 3 : 5;
      const baseMinutesToday = dailyGoalDateKey === today ? dailyStudyMinutes : 0;
      const nextDailyMinutes = Math.min(1440, baseMinutesToday + minutesCredit);

      setEmaxScore(nextScore);
      setEmaxLevel(nextLevel);
      if (nextLevel > prevKnownEmaxLevelRef.current) {
        setPendingLevelUp({ from: prevKnownEmaxLevelRef.current, to: nextLevel });
        prevKnownEmaxLevelRef.current = nextLevel;
        showToast(`EMAX Level Up! Level ${nextLevel} unlocked!`);
      }
      setCurrentStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setLastStudyDate(today);
      setTotalSessions(nextSessions);
      setDailyGoalDateKey(today);
      setDailyStudyMinutes(nextDailyMinutes);

      if (!firebaseUser) {
        achievementsToastArmedRef.current = true;
        setProgressLogs((prev) => [
          ...prev,
          {
            id: `log-${Date.now()}`,
            dateKey: today,
            category,
            activityType,
            pointsEarned: points,
            emaxLevelSnapshot: nextLevel,
            cumulativeScoreSnapshot: nextScore,
            studyHour: new Date().getHours(),
          },
        ]);
        return;
      }

      const uid = firebaseUser.uid;
      const logId = `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          currentStreak: nextStreak,
          bestStreak: nextBestStreak,
          lastStudyDate: today,
          emaxLevel: nextLevel,
          emaxScore: nextScore,
          totalSessions: nextSessions,
          dailyGoalMinutes,
          dailyStudyMinutes: nextDailyMinutes,
          dailyGoalDateKey: today,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'users', uid, 'progressLogs', logId), {
          uid,
          dateKey: today,
          category,
          activityType,
          pointsEarned: points,
          emaxLevelSnapshot: nextLevel,
          cumulativeScoreSnapshot: nextScore,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/progressLogs/${logId}`);
      }
    },
    [
      bestStreak,
      currentStreak,
      dailyGoalDateKey,
      dailyGoalMinutes,
      dailyStudyMinutes,
      emaxScore,
      firebaseUser,
      lastStudyDate,
      showToast,
      totalSessions,
    ]
  );

  const handleUpdateDailyGoal = useCallback(
    async (targetMinutes: number) => {
      const clamped = Math.min(480, Math.max(5, Math.round(targetMinutes)));
      const today = getTodayDateKey();
      setDailyGoalMinutes(clamped);
      showToast(`Daily study target set to ${clamped} minutes.`);
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      try {
        await updateDoc(doc(db, 'users', uid), {
          dailyGoalMinutes: clamped,
          dailyGoalDateKey: today,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [firebaseUser, showToast]
  );

  const handleLogStudyMinutes = useCallback(
    async (addedMinutes: number) => {
      const safeAdd = Math.min(240, Math.max(1, Math.round(addedMinutes)));
      const today = getTodayDateKey();
      const currentHour = new Date().getHours();
      const baseMinutes = dailyGoalDateKey === today ? dailyStudyMinutes : 0;
      const nextMinutes = Math.min(1440, baseMinutes + safeAdd);
      achievementsToastArmedRef.current = true;
      setDailyGoalDateKey(today);
      setDailyStudyMinutes(nextMinutes);

      let nextAchievements = unlockedAchievements;
      const unlockedEarlyBirdNow =
        currentHour >= 5 && currentHour < 11 && !unlockedAchievements.includes('early_bird');
      if (unlockedEarlyBirdNow) {
        nextAchievements = [...unlockedAchievements, 'early_bird' as AchievementId].slice(0, 12);
        lastSyncedAchievementsRef.current = [...nextAchievements].sort().join(',');
        setUnlockedAchievements(nextAchievements);
      }

      showToast(
        unlockedEarlyBirdNow
          ? `Achievement Unlocked: Early Bird! (+${safeAdd} min logged)`
          : nextMinutes >= dailyGoalMinutes && baseMinutes < dailyGoalMinutes
          ? `Logged +${safeAdd} min — Daily study goal reached!`
          : `Logged +${safeAdd} min (${nextMinutes}/${dailyGoalMinutes} min today).`
      );
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      try {
        await updateDoc(doc(db, 'users', uid), {
          dailyStudyMinutes: nextMinutes,
          dailyGoalDateKey: today,
          ...(unlockedEarlyBirdNow ? { unlockedAchievements: nextAchievements } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [dailyGoalDateKey, dailyGoalMinutes, dailyStudyMinutes, firebaseUser, showToast, unlockedAchievements]
  );

  // Sync newly earned achievements and celebrate milestones
  useEffect(() => {
    const today = getTodayDateKey();
    const todayMinutes = dailyGoalDateKey === today ? dailyStudyMinutes : 0;
    const evaluated = evaluateAchievements({
      progressLogs,
      totalSessions,
      currentStreak,
      bestStreak,
      emaxLevel,
      dailyGoalMinutes,
      dailyStudyMinutes: todayMinutes,
      flashcardDecks,
      persistedIds: unlockedAchievements,
    });
    const newlyUnlocked = evaluated.filter(
      (badge) => badge.unlocked && !unlockedAchievements.includes(badge.id)
    );
    if (newlyUnlocked.length === 0) return;

    const merged = Array.from(
      new Set<AchievementId>([...unlockedAchievements, ...newlyUnlocked.map((b) => b.id)])
    ).slice(0, 12);

    setUnlockedAchievements(merged);
    if (achievementsToastArmedRef.current) {
      showToast(`Achievement Unlocked: ${newlyUnlocked[0].title}!`);
    }

    if (!firebaseUser || !profileHydratedRef.current) return;
    const sortedKey = [...merged].sort().join(',');
    if (sortedKey === lastSyncedAchievementsRef.current) return;
    lastSyncedAchievementsRef.current = sortedKey;

    const uid = firebaseUser.uid;
    updateDoc(doc(db, 'users', uid), {
      unlockedAchievements: merged,
      updatedAt: serverTimestamp(),
    }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`));
  }, [
    bestStreak,
    currentStreak,
    dailyGoalDateKey,
    dailyGoalMinutes,
    dailyStudyMinutes,
    emaxLevel,
    firebaseUser,
    flashcardDecks,
    progressLogs,
    showToast,
    totalSessions,
    unlockedAchievements,
  ]);

  // Study Alarm & Pomodoro Loop
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const currentHM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      setAlarms((prev) =>
        prev.map((alarm) => {
          if (alarm.active && alarm.time === currentHM) {
            showToast(`Study Alarm: ${alarm.note}`);
            return { ...alarm, active: false };
          }
          return alarm;
        })
      );

      setPomodoroSeconds((sec) => {
        if (pomodoroRunning && sec > 0) {
          if (sec === 1) {
            setPomodoroRunning(false);
            showToast('Pomodoro focus block completed (+40 pts)!');
            recordStudyProgress(40, 'General', 'pomodoro');
            return 25 * 60;
          }
          return sec - 1;
        }
        return sec;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [pomodoroRunning, recordStudyProgress, showToast]);

  // Auto-scroll chat
  useEffect(() => {
    if (activeTab === 'coaching') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (activeTab === 'group') {
      groupBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, cloudGroupMessages, activeTab]);

  // Google Sign-In & Sign-Out
  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      showToast(`Signed in as ${result.user.displayName || result.user.email}`);
    } catch (err: any) {
      showToast(err?.message || 'Google Sign-In was cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    profileHydratedRef.current = false;
    prevKnownEmaxLevelRef.current = 1;
    setPendingLevelUp(null);
    setDailyGoalMinutes(30);
    setDailyStudyMinutes(0);
    setDailyGoalDateKey(getTodayDateKey());
    setUnlockedAchievements([]);
    lastSyncedAchievementsRef.current = '';
    achievementsToastArmedRef.current = false;
    setProgressLogs([]);
    setFlashcardDecks([]);
    setAlarms([]);
    setSavedHubs([]);
    setCloudGroupMessages([]);
    setTeachLearnPosts([]);
    setTalentRequests([]);
    showToast('Signed out.');
  };

  // Text-to-Speech helper
  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/[*_#`$]/g, ''));
      const langMap: Record<string, string> = {
        en: 'en-US',
        np: 'ne-NP',
        hi: 'hi-IN',
        bn: 'bn-BD',
        ur: 'ur-PK',
        zh: 'zh-CN',
        ja: 'ja-JP',
        ko: 'ko-KR',
        ar: 'ar-SA',
        es: 'es-ES',
        fr: 'fr-FR',
      };
      utterance.lang = langMap[language] || 'en-US';
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore TTS error
    }
  };

  const toggleVoiceConversation = () => {
    if (!voiceConvActive) {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        showToast('Live browser speech not supported here. Use the Mic Transcribe button instead.');
        return;
      }
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = language === 'np' ? 'ne-NP' : 'en-US';
        recognition.onresult = (event: any) => {
          const transcript = event.results[event.results.length - 1][0].transcript;
          setChatInput(transcript);
          handleAskAI(transcript);
        };
        recognition.start();
        speechRecognitionRef.current = recognition;
        setVoiceConvActive(true);
        showToast('Voice Coaching active.');
      } catch {
        showToast('Could not start speech recognition.');
      }
    } else {
      speechRecognitionRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setVoiceConvActive(false);
    }
  };

  // Inline Mic Audio Recording for Gemini 3.5 Transcribe into Chat Input
  const handleQuickMicTranscribe = async () => {
    if (chatRecorderRef.current && chatRecorderRef.current.state === 'recording') {
      chatRecorderRef.current.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setMicTranscribing(true);
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const data = await safeFetchJson<{ text?: string }>('/api/gemini/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64Data,
              mimeType: recorder.mimeType || 'audio/webm',
              language,
            }),
          });
          const transcribedText = data.text?.trim();
          if (transcribedText) {
            setChatInput((prev) => (prev ? `${prev} ${transcribedText}` : transcribedText));
            showToast('Voice transcribed into your question bar.');
          }
        } catch (err: any) {
          showToast(err?.message || 'Unable to transcribe audio right now. Please try again.');
        } finally {
          setMicTranscribing(false);
        }
      };
      chatRecorderRef.current = recorder;
      recorder.start();
      showToast('Recording audio... Tap the Mic button again when ready.');
    } catch {
      showToast('Microphone permission denied or unavailable.');
    }
  };

  // Virtual Keyboard Handlers
  const handleVirtualKey = (char: string) => {
    if (activeTab === 'group') setGroupInput((p) => p + char);
    else setChatInput((p) => p + char);
  };

  // Coaching File Upload (with automatic image compression for slow connections)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageFile(file, 1280, 0.82);
        setAttachedImage({
          data: compressed.dataUrl,
          mimeType: compressed.mimeType,
          name: file.name,
        });
        showToast(`Photo ready: ${file.name}`);
      } else {
        setChatInput(`Please walk me through this study file step by step: ${file.name}`);
      }
    } catch {
      showToast('Could not read that file. Please try another photo or shorter note.');
    } finally {
      e.target.value = '';
    }
  };

  // Server-Side Gemini AI Coaching (with safe JSON parsing, pacing mode, and one-tap retry)
  const handleAskAI = async (
    overridePrompt?: string,
    overrideOptions?: {
      image?: { data: string; mimeType: string; name: string } | null;
      pacingMode?: MentorPacingMode;
      skipUserBubble?: boolean;
    }
  ) => {
    const activeAttachment =
      overrideOptions?.image !== undefined ? overrideOptions.image : attachedImage;
    const activePacing = overrideOptions?.pacingMode || pacingMode;
    const queryText = (overridePrompt !== undefined ? overridePrompt : chatInput).trim();
    if (!queryText && !activeAttachment) return;

    const effectivePrompt =
      queryText || 'Please look at this homework photo and guide me kindly step by step.';

    const historySnapshot = chatMessages
      .filter((m) => !m.isError && m.id !== 'welcome' && m.id !== 'reset')
      .slice(-8)
      .map((m) => ({ sender: m.sender, text: m.text }));

    if (!overrideOptions?.skipUserBubble) {
      const userMessage: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: effectivePrompt,
        image: activeAttachment?.data,
        fileInfo: activeAttachment?.name,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, userMessage]);
    }

    if (overridePrompt === undefined) {
      setChatInput('');
    }
    if (overrideOptions?.image === undefined) {
      setAttachedImage(null);
    }
    setIsAiLoading(true);

    const retryPayload: RetryCoachingPayload = {
      prompt: effectivePrompt,
      image: activeAttachment || null,
      pacingMode: activePacing,
    };

    try {
      const data = await safeFetchJson<{ text?: string }>('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 60000,
        body: JSON.stringify({
          prompt: effectivePrompt,
          board: board.toUpperCase(),
          language,
          pacingMode: activePacing,
          history: historySnapshot,
          imageBase64: activeAttachment?.data,
          mimeType: activeAttachment?.mimeType,
        }),
      });

      const aiText = data.text?.trim() || 'Let us walk through this together step by step.';
      setChatMessages((prev) => [
        ...prev.filter((m) => !m.isError),
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: aiText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      const detectedCategory = classifyStudyCategory(`${effectivePrompt} ${aiText}`);
      recordStudyProgress(20, detectedCategory, 'coaching');
      if (voiceConvActive) speakText(aiText);
    } catch (err: any) {
      const errText =
        err?.message ||
        'Our study mentor had a brief connection hiccup. Please tap Retry in a moment.';
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'ai',
          text: errText,
          isError: true,
          retryPayload,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      showToast(errText);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Flashcard Deck Persistence
  const handleSaveDeck = async (deck: FlashcardDeckItem) => {
    if (!firebaseUser) {
      setFlashcardDecks((prev) => [deck, ...prev]);
      showToast(`Flashcard deck "${deck.title}" created locally.`);
      return;
    }
    const uid = firebaseUser.uid;
    const deckId = deck.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    try {
      await setDoc(doc(db, 'users', uid, 'flashcardDecks', deckId), {
        uid,
        title: deck.title.slice(0, 120),
        category: deck.category,
        board: deck.board.slice(0, 32),
        cardCount: deck.cardCount,
        masteredCount: deck.masteredCount,
        cards: deck.cards.slice(0, 25),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Flashcard deck "${deck.title}" saved to your account.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/flashcardDecks/${deckId}`);
    }
  };

  const handleUpdateDeck = async (deck: FlashcardDeckItem) => {
    if (!firebaseUser) {
      setFlashcardDecks((prev) => prev.map((d) => (d.id === deck.id ? deck : d)));
      return;
    }
    const uid = firebaseUser.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'flashcardDecks', deck.id), {
        masteredCount: deck.masteredCount,
        title: deck.title.slice(0, 120),
        cards: deck.cards.slice(0, 25),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/flashcardDecks/${deck.id}`);
    }
  };

  // Study Alarms Persistence
  const handleAddAlarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlarmTime) return;
    const note = (newAlarmNote.trim() || 'Study Focus Session').slice(0, 160);
    const alarmId = `alarm_${Date.now()}`;

    if (!firebaseUser) {
      setAlarms((prev) => [...prev, { id: alarmId, time: newAlarmTime, note, active: true }]);
      setNewAlarmTime('');
      setNewAlarmNote('');
      showToast(`Study alarm set for ${newAlarmTime}`);
      return;
    }

    const uid = firebaseUser.uid;
    try {
      await setDoc(doc(db, 'users', uid, 'studyAlarms', alarmId), {
        uid,
        time: newAlarmTime,
        note,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewAlarmTime('');
      setNewAlarmNote('');
      showToast(`Study alarm saved for ${newAlarmTime}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/studyAlarms/${alarmId}`);
    }
  };

  const handleDeleteAlarm = async (id: string) => {
    if (!firebaseUser) {
      setAlarms((prev) => prev.filter((a) => a.id !== id));
      return;
    }
    const uid = firebaseUser.uid;
    try {
      await deleteDoc(doc(db, 'users', uid, 'studyAlarms', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/studyAlarms/${id}`);
    }
  };

  // Save Learning Hub Persistence
  const handleSaveHub = async (hub: {
    hubName: string;
    region: string;
    lat: number;
    lng: number;
  }) => {
    const hubId = `hub_${Date.now()}`;
    if (!firebaseUser) {
      setSavedHubs((prev) => [...prev, { id: hubId, ...hub }]);
      showToast(`Bookmarked ${hub.hubName} locally.`);
      return;
    }
    const uid = firebaseUser.uid;
    try {
      await setDoc(doc(db, 'users', uid, 'savedHubs', hubId), {
        uid,
        hubName: hub.hubName.slice(0, 120),
        region: hub.region.slice(0, 80),
        lat: hub.lat,
        lng: hub.lng,
        createdAt: serverTimestamp(),
      });
      showToast(`Saved ${hub.hubName} to your profile.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/savedHubs/${hubId}`);
    }
  };

  // Group Chat Send
  const handleSendGroupMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = groupInput.trim();
    if (!text) return;

    if (!firebaseUser) {
      showToast('Sign in with Google to post in the live community group.');
      return;
    }
    const msgId = `msg_${Date.now()}`;
    try {
      await setDoc(doc(db, 'groupMessages', msgId), {
        authorUid: firebaseUser.uid,
        authorName: (firebaseUser.displayName || 'Student').slice(0, 80),
        badge: board.toUpperCase(),
        text: text.slice(0, 1000),
        isVoice: false,
        roomId: 'global-stem',
        createdAt: serverTimestamp(),
      });
      setGroupInput('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groupMessages/${msgId}`);
    }
  };

  // Video Publish
  const handleVideoUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upTitle.trim()) return;
    const vidUrl = upFile
      ? 'https://www.w3schools.com/html/mov_bbb.mp4'
      : 'https://www.w3schools.com/html/mov_bbb.mp4';

    if (!firebaseUser) {
      showToast('Sign in with Google to publish a community video.');
      return;
    }
    const videoId = `vid_${Date.now()}`;
    try {
      await setDoc(doc(db, 'communityVideos', videoId), {
        authorUid: firebaseUser.uid,
        authorName: (upAuthor.trim() || firebaseUser.displayName || 'Global Learner').slice(0, 80),
        title: upTitle.trim().slice(0, 140),
        category: 'Community Contribution • STEM',
        description: 'Open educational session shared with learners worldwide under MIT License.',
        videoUrl: vidUrl,
        duration: '04:30 • HD',
        views: 1,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      setUploadVideoModalOpen(false);
      setUpTitle('');
      setUpAuthor('');
      setUpFile(null);
      showToast('Video published to the Community Hub.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communityVideos/${videoId}`);
    }
  };

  // Mutual Teach & Learn Exchange Handlers
  const handlePublishTeachLearnPost = async (payload: {
    exchangeMode: TeachLearnExchangeMode;
    category: StudyCategory;
    title: string;
    content: string;
    keyTakeaway: string;
  }): Promise<boolean> => {
    if (!firebaseUser) {
      showToast('Sign in with Google to share lessons or student insights.');
      return false;
    }
    const postId = `tl_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const safeBoard = VALID_BOARDS.includes(board) ? board : 'cdc';
    try {
      await setDoc(doc(db, 'teachLearnPosts', postId), {
        authorUid: firebaseUser.uid,
        authorName: (firebaseUser.displayName || 'Global Learner').slice(0, 80),
        exchangeMode: payload.exchangeMode,
        category: payload.category,
        board: safeBoard,
        title: payload.title.slice(0, 140),
        content: payload.content.slice(0, 1500),
        keyTakeaway: payload.keyTakeaway.slice(0, 280),
        endorsementCount: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordStudyProgress(20, payload.category, 'coaching');
      showToast(
        payload.exchangeMode === 'learn_from_student'
          ? 'Student wisdom shared! (+20 EMAX pts)'
          : 'Lesson published for students! (+20 EMAX pts)'
      );
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `teachLearnPosts/${postId}`);
      return false;
    }
  };

  const handleEndorseTeachLearnPost = async (post: TeachLearnPostItem): Promise<void> => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'teachLearnPosts', post.id), {
        endorsementCount: post.endorsementCount + 1,
        updatedAt: serverTimestamp(),
      });
      if (post.exchangeMode === 'learn_from_student') {
        await recordStudyProgress(5, post.category, 'coaching');
      }
      showToast('Appreciation recorded!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teachLearnPosts/${post.id}`);
    }
  };

  const handleDeleteTeachLearnPost = async (postId: string): Promise<void> => {
    if (!firebaseUser) return;
    try {
      await deleteDoc(doc(db, 'teachLearnPosts', postId));
      showToast('Post removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teachLearnPosts/${postId}`);
    }
  };

  // Mallik Group Talent Support & Owner-Confirmed Licence Distribution Handlers
  const handleSubmitTalentLicenceRequest = async (payload: {
    studentName: string;
    regionOrSchool: string;
    talentArea: TalentArea;
    talentProof: string;
    resourceBarrier: string;
    supportTier: MallikSupportTier;
    nominatedBy: string;
  }): Promise<boolean> => {
    if (!firebaseUser) {
      showToast('Sign in with Google to submit a talent licence request.');
      return false;
    }
    const reqId = `licreq_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    try {
      await setDoc(doc(db, 'talentLicenceRequests', reqId), {
        applicantUid: firebaseUser.uid,
        studentName: payload.studentName.slice(0, 80),
        regionOrSchool: payload.regionOrSchool.slice(0, 120),
        talentArea: payload.talentArea,
        talentProof: payload.talentProof.slice(0, 1200),
        resourceBarrier: payload.resourceBarrier.slice(0, 600),
        supportTier: payload.supportTier,
        nominatedBy: payload.nominatedBy.slice(0, 80),
        status: 'pending_owner_confirmation',
        ownerConfirmed: false,
        approvedByEmail: '',
        ownerConfirmationNote: '',
        licenceCode: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        'Request submitted! Licence distribution waits for Niraj Mallik (Owner) confirmation.'
      );
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `talentLicenceRequests/${reqId}`);
      return false;
    }
  };

  const handleOwnerLicenceDecision = async (payload: {
    request: TalentLicenceRequestItem;
    decision: 'approved' | 'declined';
    ownerNote: string;
  }): Promise<boolean> => {
    if (
      !firebaseUser ||
      firebaseUser.email?.toLowerCase() !== 'nirajmallik143@gmail.com' ||
      !firebaseUser.emailVerified
    ) {
      showToast('Only Owner Niraj Mallik (nirajmallik143@gmail.com) can confirm licence distribution.');
      return false;
    }

    const year = new Date().getFullYear();
    const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    const licenceCode =
      payload.decision === 'approved' ? `MG-LIC-${year}-${randomSuffix}` : '';

    try {
      await updateDoc(doc(db, 'talentLicenceRequests', payload.request.id), {
        status: payload.decision,
        ownerConfirmed: payload.decision === 'approved',
        approvedByEmail: 'nirajmallik143@gmail.com',
        ownerConfirmationNote: payload.ownerNote.slice(0, 400),
        licenceCode,
        updatedAt: serverTimestamp(),
      });
      showToast(
        payload.decision === 'approved'
          ? `Owner Confirmed: Mallik Group Licence ${licenceCode} issued to ${payload.request.studentName}!`
          : `Updated request for ${payload.request.studentName}.`
      );
      return true;
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `talentLicenceRequests/${payload.request.id}`
      );
      return false;
    }
  };

  const activeKeys = keyboardsData[language] || keyboardsData.en;
  const allVideos = [...cloudVideos, ...defaultVideos];
  const allGroupMessages = [...seedGroupMessages, ...cloudGroupMessages];

  return (
    <div className="flex flex-col min-h-screen relative text-slate-100 selection:bg-cyan-500 selection:text-slate-950">
      <Background3DView
        immersivePeek={immersive3DPeek}
        onClosePeek={() => setImmersive3DPeek(false)}
      />

      {/* Google Maps Platform Quota Exceeded Sticky Notice */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 pt-4">
        <div className="glass-card rounded-3xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full border-2 border-cyan-400/60 shadow-lg shadow-cyan-500/20 overflow-hidden flex-shrink-0 bg-slate-950">
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/357107676_03f698c2.jpeg`}
                alt="Mallik Group For Humanity Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                {t.appTitle}
              </h1>
              <p className="text-xs text-slate-300">
                {t.devBy}{' '}
                <span className="text-cyan-400 font-semibold">Niraj Mallik (Mallik Group) 🇳🇵</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end flex-wrap">
            {firebaseUser ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium truncate max-w-[140px]">
                  {firebaseUser.displayName || firebaseUser.email}
                </span>
                <button
                  onClick={handleSignOut}
                  className="min-h-[40px] bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-bold px-3.5 py-2 rounded-xl border border-rose-500/30 transition"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="min-h-[40px] bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold px-4 py-2 rounded-xl transition flex items-center gap-2"
              >
                <i className="fa-brands fa-google" />
                <span>{authBusy ? 'Signing In...' : 'Sign in with Google'}</span>
              </button>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden min-h-[40px] bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-700 flex items-center gap-1.5"
            >
              <i className="fa-solid fa-bars" />
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Toolbar: Board + Language + Virtual Keyboard + Install */}
        <div className="mt-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 glass-card p-3 rounded-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 min-h-[40px] rounded-xl border border-slate-800">
              <i className="fa-solid fa-graduation-cap text-cyan-400 text-xs flex-shrink-0" />
              <select
                value={board}
                onChange={(e) => {
                  setBoard(e.target.value);
                  showToast(`Curriculum set to ${e.target.options[e.target.selectedIndex].text}`);
                }}
                className="w-full bg-transparent text-xs leading-5 py-1 text-white focus:outline-none cursor-pointer"
              >
                <option value="cdc" className="bg-slate-900">Nepal CDC (Grades 1-12 &amp; SEE)</option>
                <option value="neb" className="bg-slate-900">Nepal NEB (+2 Science &amp; Mgmt)</option>
                <option value="cambridge" className="bg-slate-900">Cambridge IGCSE / A-Level</option>
                <option value="ib" className="bg-slate-900">International Baccalaureate</option>
                <option value="cbse" className="bg-slate-900">CBSE / NCERT Board</option>
              </select>
            </div>

            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 min-h-[40px] rounded-xl border border-slate-800">
              <i className="fa-solid fa-globe text-amber-400 text-xs flex-shrink-0" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-transparent text-xs leading-5 py-1 text-white focus:outline-none cursor-pointer sm:max-w-[170px]"
              >
                <option value="en" className="bg-slate-900">English</option>
                <option value="np" className="bg-slate-900">नेपाली (Nepali)</option>
                <option value="hi" className="bg-slate-900">हिन्दी (Hindi)</option>
                <option value="ur" className="bg-slate-900">اردو (Urdu)</option>
                <option value="bn" className="bg-slate-900">বাংলা (Bengali)</option>
                <option value="zh" className="bg-slate-900">中文 (Mandarin)</option>
                <option value="ja" className="bg-slate-900">日本語 (Japanese)</option>
                <option value="ko" className="bg-slate-900">한국어 (Korean)</option>
                <option value="ar" className="bg-slate-900">العربية (Arabic)</option>
                <option value="es" className="bg-slate-900">Español</option>
                <option value="fr" className="bg-slate-900">Français</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setImmersive3DPeek(true)}
              className="min-h-[38px] bg-slate-800/90 hover:bg-slate-700 text-cyan-200 text-xs font-semibold px-3 py-1.5 rounded-xl border border-cyan-400/40 flex items-center gap-1.5 transition"
              title="Open 3D View 🇳🇵 (Respiratory System, My Repository 3D & Himalayan 3D)"
            >
              <i className="fa-solid fa-cubes text-cyan-400" />
              <span>3D View 🇳🇵</span>
            </button>
            <button
              onClick={() => setKeyboardOpen(!keyboardOpen)}
              className="min-h-[38px] bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 transition"
            >
              <i className="fa-solid fa-keyboard" />
              <span>{t.kbToggle}</span>
            </button>
            {!isInstalled && (
              <button
                onClick={async () => {
                  if (isInstallable) await install();
                  else setInstallModalOpen(true);
                }}
                className="min-h-[38px] bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl border border-cyan-500/30 flex items-center gap-1.5 transition"
              >
                <i className="fa-solid fa-cloud-arrow-down text-cyan-400" />
                <span>{isInstallable ? 'Install App' : t.txtOnetap}</span>
              </button>
            )}
          </div>
        </div>

        {/* Virtual Script Keyboard */}
        {keyboardOpen && (
          <div className="mt-2 glass-card p-3 rounded-2xl space-y-2 border border-cyan-500/30">
            <div className="flex items-center justify-between text-xs text-slate-300 px-1">
              <span className="font-bold text-cyan-400">{t.kbTitle} ({language.toUpperCase()})</span>
              <button onClick={() => setKeyboardOpen(false)} className="text-slate-400 hover:text-white">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="grid grid-cols-10 gap-1.5 max-h-44 overflow-y-auto p-1">
              {activeKeys.map((k, idx) => (
                <button key={idx} onClick={() => handleVirtualKey(k)} className="virtual-key">
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Navigation & Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 mt-4 mb-10">
        <nav
          className={`flex flex-col md:flex-row gap-2 overflow-x-auto pb-2 ${
            mobileMenuOpen ? 'flex' : 'hidden md:flex'
          }`}
        >
          {[
            { id: 'coaching', icon: 'fa-brain', label: t.tCoaching },
            { id: 'progress', icon: 'fa-chart-line', label: 'Progress' },
            { id: 'teachlearn', icon: 'fa-hand-holding-heart', label: 'Teach & Licences' },
            { id: 'emax', icon: 'fa-atom', label: t.tEmax },
            { id: 'studio', icon: 'fa-wand-magic-sparkles', label: 'Media & Audio Studio' },
            { id: 'hubs', icon: 'fa-map-location-dot', label: 'Learning Hubs Map' },
            { id: 'videos', icon: 'fa-video', label: t.tVideos },
            { id: 'alarm', icon: 'fa-clock', label: t.tAlarm },
            { id: 'group', icon: 'fa-users', label: t.tGroup },
            { id: 'mission', icon: 'fa-heart-pulse', label: t.tMission },
            { id: 'bank', icon: 'fa-address-book', label: t.tBank },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as ActiveTab);
                setMobileMenuOpen(false);
              }}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
                activeTab === tab.id
                  ? 'nav-tab-active'
                  : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <i className={`fa-solid ${tab.icon}`} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Tab: AI Coaching */}
        {activeTab === 'coaching' && (
          <section className="mt-4 space-y-4">
            <div className="glass-card rounded-3xl min-h-[520px] h-[68dvh] max-h-[760px] flex flex-col overflow-hidden">
              <div className="bg-slate-900/90 px-4 sm:px-5 py-3 border-b border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-white tracking-wide">
                    {t.coachingTitle}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        setActiveDeckId(null);
                        setFlashcardStudioOpen(true);
                      }}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <i className="fa-solid fa-layer-group" />
                      <span>Flashcards ({flashcardDecks.length})</span>
                    </button>
                    <button
                      onClick={toggleVoiceConversation}
                      className={`min-h-[36px] text-xs px-3 py-1 rounded-xl border flex items-center gap-1.5 transition ${
                        voiceConvActive
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-slate-800 border-slate-700 text-cyan-300 hover:text-white'
                      }`}
                    >
                      <i className="fa-solid fa-microphone-lines" />
                      <span>{voiceConvActive ? 'Voice: On' : 'Voice: Off'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setChatMessages([
                          {
                            id: 'reset',
                            sender: 'ai',
                            text: t.welcome,
                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          },
                        ]);
                        setAttachedImage(null);
                      }}
                      className="min-h-[36px] text-xs text-slate-300 hover:text-white bg-slate-800 px-3 py-1 rounded-xl"
                    >
                      {t.btnReset}
                    </button>
                  </div>
                </div>

                {/* Calm Pacing Selector */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">Mentor pace:</span>
                  {PACING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPacingMode(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        pacingMode === opt.id
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4 text-sm">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {msg.isError ? (
                      <div className="max-w-[92%] sm:max-w-[85%] rounded-2xl rounded-tl-none p-4 bg-amber-950/55 border border-amber-500/40 text-amber-100 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <i className="fa-solid fa-circle-info text-amber-300 mt-0.5" />
                          <div className="space-y-1">
                            <p className="text-xs sm:text-sm font-semibold text-white">{msg.text}</p>
                            <p className="text-[11px] text-amber-200/85">
                              Helpful tips: check your internet connection, try a shorter question or smaller photo, or switch to &ldquo;Explain simply&rdquo;.
                            </p>
                          </div>
                        </div>
                        {msg.retryPayload && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isAiLoading}
                              onClick={() =>
                                handleAskAI(msg.retryPayload!.prompt, {
                                  image: msg.retryPayload!.image,
                                  pacingMode: msg.retryPayload!.pacingMode,
                                  skipUserBubble: true,
                                })
                              }
                              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition"
                            >
                              <i className="fa-solid fa-rotate-right" />
                              <span>Retry</span>
                            </button>
                            <button
                              type="button"
                              disabled={isAiLoading}
                              onClick={() => {
                                setPacingMode('simple');
                                handleAskAI(msg.retryPayload!.prompt, {
                                  image: msg.retryPayload!.image,
                                  pacingMode: 'simple',
                                  skipUserBubble: true,
                                });
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/30 text-amber-200 font-semibold text-xs transition"
                            >
                              Try &ldquo;Explain simply&rdquo;
                            </button>
                          </div>
                        )}
                        <span className="block text-[10px] opacity-60 text-right font-mono">
                          {msg.timestamp}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`max-w-[90%] sm:max-w-[85%] rounded-2xl p-4 leading-relaxed ${
                          msg.sender === 'user'
                            ? 'bg-cyan-600 text-white rounded-tr-none'
                            : 'bg-slate-800/90 border border-slate-700 text-slate-100 rounded-tl-none'
                        }`}
                      >
                        {msg.image && (
                          <img
                            src={msg.image}
                            alt="Uploaded homework"
                            className="max-h-48 rounded-xl border border-white/20 object-cover mb-2"
                          />
                        )}
                        {msg.sender === 'ai' ? (
                          <FormattedMessageText text={msg.text} />
                        ) : (
                          <div className="whitespace-pre-line text-xs sm:text-sm" dir="auto">
                            {msg.text}
                          </div>
                        )}

                        {msg.sender === 'ai' && msg.id !== 'welcome' && msg.id !== 'reset' && (
                          <div className="mt-3 pt-2.5 border-t border-slate-700/70 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => speakText(msg.text)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-950 text-cyan-300 text-[11px] font-semibold flex items-center gap-1"
                            >
                              <i className="fa-solid fa-volume-high" />
                              <span>Listen</span>
                            </button>
                            <button
                              type="button"
                              disabled={isAiLoading}
                              onClick={() => {
                                setPacingMode('simple');
                                handleAskAI(
                                  'Can you explain that even more simply with one everyday example?',
                                  { pacingMode: 'simple' }
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-950 text-emerald-300 text-[11px] font-semibold"
                            >
                              Explain simpler
                            </button>
                            <button
                              type="button"
                              disabled={isAiLoading}
                              onClick={() =>
                                handleAskAI(
                                  'Give me one gentle practice question to test if I understood this.',
                                  { pacingMode }
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-950 text-indigo-300 text-[11px] font-semibold"
                            >
                              Quick check-in question
                            </button>
                          </div>
                        )}

                        <span className="block text-[10px] opacity-60 text-right mt-1.5 font-mono">
                          {msg.timestamp}
                        </span>
                      </div>
                    )}
                  </div>
                ))}

                {isAiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-cyan-500/30 text-xs text-cyan-200 flex items-center gap-2">
                      <i className="fa-solid fa-spinner fa-spin" />
                      <span>Preparing a calm, step-by-step {board.toUpperCase()} explanation...</span>
                    </div>
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>

              <input
                ref={coachingFileInputRef}
                type="file"
                accept="image/*,.pdf,.txt"
                className="hidden"
                onChange={handleFileUpload}
              />
              <input
                ref={coachingCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileUpload}
              />

              {/* Quick Prompts & Attachments */}
              <div className="px-4 py-2.5 bg-slate-900/60 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() =>
                      handleAskAI("I'm feeling a little stuck or overwhelmed on this topic. Can we take a calm breath and review the basics step by step?")
                    }
                    className="bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-emerald-500/30"
                  >
                    Feeling stuck? Slow down
                  </button>
                  <button
                    onClick={() => handleAskAI('Explain Photosynthesis light and dark reactions step by step.')}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-slate-700"
                  >
                    Photosynthesis
                  </button>
                  <button
                    onClick={() => handleAskAI('Derive Planck-Einstein Photon Energy and de Broglie matter wavelength formulas.')}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-slate-700"
                  >
                    Quantum Physics
                  </button>
                  <button
                    onClick={() => handleAskAI('Solve quadratic equations using the quadratic formula with steps.')}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-slate-700"
                  >
                    Quadratic Equations
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => coachingFileInputRef.current?.click()}
                    className="min-h-[38px] bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-cyan-500/30"
                  >
                    {t.btnUpload}
                  </button>
                  <button
                    onClick={() => coachingCameraInputRef.current?.click()}
                    className="min-h-[38px] bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs px-3 py-1.5 rounded-xl whitespace-nowrap border border-emerald-500/30"
                  >
                    {t.btnCamera}
                  </button>
                </div>
              </div>

              {attachedImage && (
                <div className="px-4 py-1.5 bg-cyan-950/50 border-t border-cyan-500/30 flex items-center justify-between text-xs text-cyan-200">
                  <span className="truncate">Attached: {attachedImage.name}</span>
                  <button onClick={() => setAttachedImage(null)} className="text-rose-300 font-bold">
                    Remove
                  </button>
                </div>
              )}

              {/* Input Row */}
              <div className="p-3 sm:p-3.5 bg-slate-950/90 border-t border-slate-800 flex gap-2 items-center">
                <button
                  onClick={handleQuickMicTranscribe}
                  disabled={micTranscribing}
                  title="Record and transcribe voice question"
                  className="w-11 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center justify-center flex-shrink-0"
                >
                  <i className={`fa-solid ${micTranscribing ? 'fa-spinner fa-spin' : 'fa-microphone'}`} />
                </button>
                <input
                  type="text"
                  dir="auto"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAskAI();
                  }}
                  placeholder={t.placeholder}
                  className="min-w-0 flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm leading-5 text-white focus:border-cyan-500 outline-none"
                />
                <button
                  onClick={() => handleAskAI()}
                  disabled={isAiLoading}
                  className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 w-11 h-11 rounded-xl flex items-center justify-center text-slate-950 font-bold flex-shrink-0"
                  title="Send Question"
                >
                  <i className="fa-solid fa-paper-plane text-sm" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Tab: Progress Dashboard */}
        {activeTab === 'progress' && (
          <ProgressDashboard
            currentStreak={currentStreak}
            bestStreak={bestStreak}
            emaxLevel={emaxLevel}
            emaxScore={emaxScore}
            totalSessions={totalSessions}
            progressLogs={progressLogs}
            flashcardDecks={flashcardDecks}
            pendingLevelUp={pendingLevelUp}
            onConsumeLevelUp={() => setPendingLevelUp(null)}
            dailyGoalMinutes={dailyGoalMinutes}
            dailyStudyMinutes={dailyGoalDateKey === getTodayDateKey() ? dailyStudyMinutes : 0}
            onUpdateDailyGoal={handleUpdateDailyGoal}
            onLogStudyMinutes={handleLogStudyMinutes}
            unlockedAchievements={unlockedAchievements}
            onOpenFlashcards={(deckId) => {
              setActiveDeckId(deckId || null);
              setFlashcardStudioOpen(true);
            }}
          />
        )}

        {/* Tab: Quantum Circuit & EMAX Arena */}
        {activeTab === 'emax' && (
          <QuantumGameArena
            emaxLevel={emaxLevel}
            emaxScore={emaxScore}
            onAwardPoints={(pts, label) => {
              recordStudyProgress(pts, 'Quantum Physics', 'emax');
              showToast(`+${pts} pts (${label})`);
            }}
          />
        )}

        {/* Tab: Creative Media & Audio Studio */}
        {activeTab === 'studio' && (
          <CreativeMediaStudio
            language={language}
            onSendTranscriptToCoach={(txt) => {
              setActiveTab('coaching');
              handleAskAI(txt);
            }}
          />
        )}

        {/* Tab: Global Learning Hubs Map */}
        {activeTab === 'hubs' && (
          <GlobalLearningMap
            language={language}
            savedHubs={savedHubs}
            onSaveHub={handleSaveHub}
          />
        )}

        {/* Tab: Community Video Hub */}
        {activeTab === 'videos' && (
          <section className="mt-4 space-y-4">
            <div className="glass-card p-6 md:p-8 rounded-3xl space-y-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                    {t.vidSubtitle}
                  </span>
                  <h2 className="text-xl md:text-2xl font-extrabold text-white mt-1">
                    {t.vidMainTitle}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl">{t.vidDesc}</p>
                </div>
                <button
                  onClick={() => setUploadVideoModalOpen(true)}
                  className="min-h-[44px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-5 py-2.5 rounded-xl transition flex items-center gap-2"
                >
                  <i className="fa-solid fa-video" />
                  <span>{t.btnUploadVid}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {allVideos.map((vid) => (
                  <div
                    key={vid.id}
                    className="bg-slate-900/90 rounded-2xl border border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="relative h-52 bg-slate-950 flex items-center justify-center overflow-hidden">
                      <img
                        src={vid.thumbnail}
                        alt={vid.title}
                        className="absolute inset-0 w-full h-full object-cover opacity-60"
                      />
                      <button
                        onClick={() => setActiveVideoModal(vid)}
                        className="relative z-10 w-14 h-14 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center text-xl shadow-xl transition"
                      >
                        <i className="fa-solid fa-play ml-1" />
                      </button>
                    </div>
                    <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] text-cyan-400 font-mono uppercase block">
                          {vid.category}
                        </span>
                        <h3 className="text-sm font-bold text-white mt-1">{vid.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">{vid.description}</p>
                      </div>
                      <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                        <span>{vid.author}</span>
                        <button
                          onClick={() => setActiveVideoModal(vid)}
                          className="text-cyan-300 hover:underline font-semibold"
                        >
                          Watch Video
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Tab: Study Alarm & Pomodoro */}
        {activeTab === 'alarm' && (
          <section className="mt-4 space-y-4">
            <div className="glass-card p-6 md:p-8 rounded-3xl space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <span className="text-xs font-bold text-cyan-400 uppercase">{t.alarmSubtitle}</span>
                <h2 className="text-xl md:text-2xl font-extrabold text-white mt-1">{t.alarmMainTitle}</h2>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/80 border border-cyan-500/30 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-cyan-400 uppercase">Pomodoro Focus Interval</span>
                  <div className="text-3xl font-extrabold font-mono text-white mt-1 tabular-nums">
                    {String(Math.floor(pomodoroSeconds / 60)).padStart(2, '0')}:
                    {String(pomodoroSeconds % 60).padStart(2, '0')}
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setPomodoroRunning(!pomodoroRunning)}
                    className={`min-h-[44px] px-5 rounded-xl text-xs font-bold ${
                      pomodoroRunning ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {pomodoroRunning ? 'Pause' : 'Start 25-Min Focus'}
                  </button>
                  <button
                    onClick={() => {
                      setPomodoroRunning(false);
                      setPomodoroSeconds(25 * 60);
                    }}
                    className="min-h-[44px] px-4 rounded-xl text-xs bg-slate-800 text-slate-300 border border-slate-700"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form onSubmit={handleAddAlarm} className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white">{t.alarmSetTitle}</h3>
                  <input
                    type="time"
                    value={newAlarmTime}
                    onChange={(e) => setNewAlarmTime(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono"
                  />
                  <input
                    type="text"
                    value={newAlarmNote}
                    onChange={(e) => setNewAlarmNote(e.target.value)}
                    placeholder="Study topic reminder..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                  />
                  <button type="submit" className="w-full min-h-[44px] bg-cyan-500 text-slate-950 font-bold rounded-xl">
                    {t.btnSetAlarm}
                  </button>
                </form>

                <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white">{t.alarmActiveTitle}</h3>
                  {alarms.length === 0 ? (
                    <p className="text-slate-400">{t.txtNoAlarms}</p>
                  ) : (
                    alarms.map((alarm) => (
                      <div key={alarm.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                        <div>
                          <span className="font-mono font-bold text-cyan-300">{alarm.time}</span>
                          <p className="text-slate-300">{alarm.note}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteAlarm(alarm.id)}
                          className="text-rose-300 bg-rose-950/50 px-3 py-1 rounded-lg"
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Tab: Peer Discussion Group */}
        {activeTab === 'group' && (
          <section className="mt-4">
            <div className="glass-card rounded-3xl h-[540px] flex flex-col overflow-hidden">
              <div className="bg-slate-900/90 px-6 py-3 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-white">{t.groupHeaderTitle}</span>
                <span className="text-xs text-cyan-300 font-mono">Room: global-stem</span>
              </div>
              <div className="flex-1 p-5 overflow-y-auto space-y-3 text-xs sm:text-sm">
                {allGroupMessages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.isSelf ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl p-3.5 ${
                        msg.isSelf ? 'bg-cyan-600 text-white' : 'bg-slate-800/90 border border-slate-700 text-slate-200'
                      }`}
                    >
                      <p className="font-bold text-[11px] text-cyan-300 mb-1">{msg.author}</p>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))}
                <div ref={groupBottomRef} />
              </div>
              <form onSubmit={handleSendGroupMessage} className="p-4 bg-slate-950 border-t border-slate-800 flex gap-2">
                <input
                  type="text"
                  value={groupInput}
                  onChange={(e) => setGroupInput(e.target.value)}
                  placeholder="Share a derivation or question..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
                />
                <button type="submit" className="min-h-[44px] px-5 bg-cyan-500 text-slate-950 font-bold rounded-xl text-xs">
                  Send
                </button>
              </form>
            </div>
          </section>
        )}

        {/* Tab: Teach Students, Learn From Students & Mallik Group Talent Licences */}
        {activeTab === 'teachlearn' && (
          <TeachLearnLicenceHub
            isSignedIn={Boolean(firebaseUser)}
            currentUid={firebaseUser?.uid || null}
            currentUserName={firebaseUser?.displayName || 'Global Learner'}
            currentUserEmail={firebaseUser?.email || null}
            board={board}
            teachLearnPosts={teachLearnPosts}
            talentRequests={talentRequests}
            onSignIn={handleGoogleSignIn}
            onPublishPost={handlePublishTeachLearnPost}
            onEndorsePost={handleEndorseTeachLearnPost}
            onDeletePost={handleDeleteTeachLearnPost}
            onAskMentorAboutPost={(post) => {
              setActiveTab('coaching');
              handleAskAI(
                post.exchangeMode === 'learn_from_student'
                  ? `A student shared this insight titled "${post.title}" (${post.category}): "${post.content}". Let's learn from their perspective and deepen it together!`
                  : `Please walk me through this lesson titled "${post.title}" (${post.category}): "${post.content}".`
              );
            }}
            onSubmitTalentRequest={handleSubmitTalentLicenceRequest}
            onOwnerDecision={handleOwnerLicenceDecision}
            onToast={showToast}
          />
        )}

        {/* Tab: Mission & MIT License */}
        {activeTab === 'mission' && (
          <section className="mt-4 space-y-5">
            <div className="glass-card p-6 md:p-8 rounded-3xl space-y-6">
              <div className="relative rounded-2xl overflow-hidden border border-cyan-500/30 h-56 md:h-64 bg-slate-950">
                <img
                  src={`${import.meta.env.BASE_URL}assets/aistudio/mallik_group_3d_logo_be051f10.png`}
                  alt="Mallik Group Technology Innovation Origin 3D Himalayan View"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent flex items-end justify-between p-5 gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={`${import.meta.env.BASE_URL}assets/aistudio/357107676_03f698c2.jpeg`}
                      alt="Mallik Group For Humanity Logo"
                      className="w-14 h-14 rounded-full border-2 border-cyan-400 object-cover shadow-lg"
                    />
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                        Technology Innovation Origin 🇳🇵
                      </span>
                      <h2 className="text-lg md:text-2xl font-extrabold text-white">
                        {t.missionMainTitle}
                      </h2>
                    </div>
                  </div>
                  <button
                    onClick={() => setImmersive3DPeek(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap transition flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-cubes" />
                    <span>Open 3D View</span>
                  </button>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{t.missionDesc}</p>
              <div className="bg-slate-950 p-5 rounded-2xl border border-cyan-500/30 font-mono text-xs text-slate-300 space-y-2">
                <p className="font-bold text-cyan-400">{t.mitTitle}</p>
                <p>Copyright © 2024-2026 Niraj Mallik (Mallik Group 🇳🇵)</p>
                <p className="text-slate-400 leading-relaxed">{t.mitBody}</p>
              </div>
            </div>
          </section>
        )}

        {/* Tab: Contacts & Support */}
        {activeTab === 'bank' && (
          <section className="mt-4">
            <div className="glass-card p-6 rounded-3xl space-y-5">
              <h2 className="text-lg font-bold text-white">{t.bankMainTitle}</h2>
              <p className="text-xs text-slate-400">{t.bankDesc}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  Email: <a href="mailto:nirajmallik143@gmail.com" className="text-cyan-300">nirajmallik143@gmail.com</a>
                </div>
                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  WhatsApp: <a href="https://wa.me/971502297451" className="text-emerald-300">+971 50 229 7451</a>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="relative z-10 p-6 text-center text-xs text-slate-500 border-t border-slate-900 mt-auto">
        <p>{t.footerText}</p>
      </footer>

      {/* Flashcard Studio Modal */}
      <FlashcardStudio
        isOpen={flashcardStudioOpen}
        onClose={() => setFlashcardStudioOpen(false)}
        chatMessages={chatMessages}
        board={board}
        language={language}
        decks={flashcardDecks}
        initialDeckId={activeDeckId}
        onSaveDeck={handleSaveDeck}
        onUpdateDeck={handleUpdateDeck}
        onLogStudyPoints={(pts, cat) => recordStudyProgress(pts, cat, 'flashcards')}
      />

      {/* Video Player Modal */}
      {activeVideoModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card p-6 rounded-3xl max-w-xl w-full border border-cyan-500/40 relative space-y-4">
            <button
              onClick={() => setActiveVideoModal(null)}
              className="absolute top-4 right-4 text-slate-300 hover:text-white w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center"
            >
              <i className="fa-solid fa-xmark" />
            </button>
            <h3 className="text-sm font-bold text-white pr-8">{activeVideoModal.title}</h3>
            <video src={activeVideoModal.videoUrl} controls autoPlay className="w-full h-64 rounded-2xl bg-slate-950" />
            <p className="text-xs text-slate-300">{activeVideoModal.description}</p>
          </div>
        </div>
      )}

      {/* Upload Video Modal */}
      {uploadVideoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card p-6 rounded-3xl max-w-md w-full border border-emerald-500/40 relative space-y-4">
            <button
              onClick={() => setUploadVideoModalOpen(false)}
              className="absolute top-4 right-4 text-slate-300 hover:text-white w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center"
            >
              <i className="fa-solid fa-xmark" />
            </button>
            <h3 className="text-base font-bold text-white">{t.upModalTitle}</h3>
            <form onSubmit={handleVideoUploadSubmit} className="space-y-3 text-xs">
              <input
                type="text"
                value={upAuthor}
                onChange={(e) => setUpAuthor(e.target.value)}
                placeholder="Author name..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
              />
              <input
                type="text"
                value={upTitle}
                onChange={(e) => setUpTitle(e.target.value)}
                placeholder="Video title..."
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
              />
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setUpFile(e.target.files?.[0] || null)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-300"
              />
              <button type="submit" className="w-full min-h-[44px] bg-emerald-500 text-slate-950 font-bold rounded-xl">
                {t.btnPubVid}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PWA Install Modal */}
      {installModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card p-6 rounded-3xl max-w-sm w-full border border-cyan-500/30 text-center space-y-4">
            <img
              src={`${import.meta.env.BASE_URL}assets/aistudio/357107676_03f698c2.jpeg`}
              alt="Mallik Group App Icon"
              className="w-16 h-16 rounded-full mx-auto object-cover border-2 border-cyan-400"
            />
            <h3 className="text-base font-bold text-white">{t.instTitle}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isIOS
                ? 'On iPhone or iPad Safari: tap the Share button at the bottom bar, then choose "Add to Home Screen" to install Sikshya 7G as a full-screen app.'
                : t.instDesc}
            </p>
            <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 text-left text-[11px] text-slate-300 space-y-1.5">
              <p className="font-bold text-cyan-300">Direct Install Steps:</p>
              <p>• <strong>Android / Chrome / Edge:</strong> Open browser menu (⋮) and tap <strong>Install App</strong> or <strong>Add to Home screen</strong>.</p>
              <p>• <strong>iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</p>
              <p>• <strong>Desktop:</strong> Click the <strong>Install</strong> icon inside the address bar.</p>
            </div>
            <button
              onClick={() => setInstallModalOpen(false)}
              className="w-full min-h-[44px] bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl text-xs transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-cyan-500/40 text-white text-xs px-4 py-3 rounded-2xl shadow-2xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
