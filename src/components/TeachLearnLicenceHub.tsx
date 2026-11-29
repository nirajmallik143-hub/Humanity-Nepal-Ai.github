import React, { useMemo, useState } from 'react';
import {
  MallikSupportTier,
  StudyCategory,
  TalentArea,
  TalentLicenceRequestItem,
  TeachLearnExchangeMode,
  TeachLearnPostItem,
} from '../types/app';

const OWNER_EMAIL = 'nirajmallik143@gmail.com';

interface TeachLearnLicenceHubProps {
  isSignedIn: boolean;
  currentUid: string | null;
  currentUserName: string;
  currentUserEmail: string | null;
  board: string;
  teachLearnPosts: TeachLearnPostItem[];
  talentRequests: TalentLicenceRequestItem[];
  onSignIn: () => void;
  onPublishPost: (payload: {
    exchangeMode: TeachLearnExchangeMode;
    category: StudyCategory;
    title: string;
    content: string;
    keyTakeaway: string;
  }) => Promise<boolean>;
  onEndorsePost: (post: TeachLearnPostItem) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onAskMentorAboutPost: (post: TeachLearnPostItem) => void;
  onSubmitTalentRequest: (payload: {
    studentName: string;
    regionOrSchool: string;
    talentArea: TalentArea;
    talentProof: string;
    resourceBarrier: string;
    supportTier: MallikSupportTier;
    nominatedBy: string;
  }) => Promise<boolean>;
  onOwnerDecision: (payload: {
    request: TalentLicenceRequestItem;
    decision: 'approved' | 'declined';
    ownerNote: string;
  }) => Promise<boolean>;
  onToast: (msg: string) => void;
}

const CATEGORIES: StudyCategory[] = [
  'Computer Science',
  'Mathematics',
  'Science',
  'Quantum Physics',
  'General',
];

const TALENT_AREAS: TalentArea[] = [
  'Coding & AI',
  'Quantum & Physics',
  'Mathematics',
  'Science & Engineering',
  'Creative Innovation',
];

const SUPPORT_TIERS: MallikSupportTier[] = [
  'Mallik Group Full Learning & Tech Licence',
  'Hardware / Study Resource Grant',
  '1-on-1 Mentorship & Exam Sponsorship',
];

export const TeachLearnLicenceHub: React.FC<TeachLearnLicenceHubProps> = ({
  isSignedIn,
  currentUid,
  currentUserName,
  currentUserEmail,
  board,
  teachLearnPosts,
  talentRequests,
  onSignIn,
  onPublishPost,
  onEndorsePost,
  onDeletePost,
  onAskMentorAboutPost,
  onSubmitTalentRequest,
  onOwnerDecision,
  onToast,
}) => {
  const isOwnerAdmin =
    Boolean(currentUserEmail) &&
    currentUserEmail!.trim().toLowerCase() === OWNER_EMAIL;

  const [sectionView, setSectionView] = useState<'exchange' | 'licences'>('exchange');
  const [exchangeFilter, setExchangeFilter] = useState<'all' | TeachLearnExchangeMode>('all');

  // Publish Teach & Learn form state
  const [exchangeMode, setExchangeMode] = useState<TeachLearnExchangeMode>('teach_student');
  const [postCategory, setPostCategory] = useState<StudyCategory>('Computer Science');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postTakeaway, setPostTakeaway] = useState('');
  const [publishingPost, setPublishingPost] = useState(false);
  const [endorsedIds, setEndorsedIds] = useState<Record<string, boolean>>({});

  // Mallik Group Licence Application / Nomination form state
  const [studentName, setStudentName] = useState('');
  const [regionOrSchool, setRegionOrSchool] = useState('');
  const [talentArea, setTalentArea] = useState<TalentArea>('Coding & AI');
  const [talentProof, setTalentProof] = useState('');
  const [resourceBarrier, setResourceBarrier] = useState('');
  const [supportTier, setSupportTier] = useState<MallikSupportTier>(
    'Mallik Group Full Learning & Tech Licence'
  );
  const [nominatedBy, setNominatedBy] = useState('');
  const [submittingLicence, setSubmittingLicence] = useState(false);

  // Mandatory Owner Confirmation modal state
  const [confirmModalState, setConfirmModalState] = useState<{
    request: TalentLicenceRequestItem;
    decision: 'approved' | 'declined';
  } | null>(null);
  const [ownerConfirmedCheckbox, setOwnerConfirmedCheckbox] = useState(false);
  const [ownerNoteInput, setOwnerNoteInput] = useState('');
  const [ownerProcessing, setOwnerProcessing] = useState(false);

  const filteredPosts = useMemo(() => {
    if (exchangeFilter === 'all') return teachLearnPosts;
    return teachLearnPosts.filter((p) => p.exchangeMode === exchangeFilter);
  }, [exchangeFilter, teachLearnPosts]);

  const teachCount = useMemo(
    () => teachLearnPosts.filter((p) => p.exchangeMode === 'teach_student').length,
    [teachLearnPosts]
  );
  const learnFromStudentCount = useMemo(
    () => teachLearnPosts.filter((p) => p.exchangeMode === 'learn_from_student').length,
    [teachLearnPosts]
  );
  const pendingCount = useMemo(
    () => talentRequests.filter((r) => r.status === 'pending_owner_confirmation').length,
    [talentRequests]
  );

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const cleanTitle = postTitle.trim();
    const cleanContent = postContent.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 140) {
      onToast('Please enter a title between 3 and 140 characters.');
      return;
    }
    if (cleanContent.length < 10 || cleanContent.length > 1500) {
      onToast('Please write at least 10 characters explaining the lesson or student insight.');
      return;
    }
    setPublishingPost(true);
    try {
      const ok = await onPublishPost({
        exchangeMode,
        category: postCategory,
        title: cleanTitle,
        content: cleanContent,
        keyTakeaway: postTakeaway.trim().slice(0, 280),
      });
      if (ok) {
        setPostTitle('');
        setPostContent('');
        setPostTakeaway('');
      }
    } finally {
      setPublishingPost(false);
    }
  };

  const handleNominateFromPost = (post: TeachLearnPostItem) => {
    setSectionView('licences');
    setStudentName(post.authorName);
    setTalentProof(
      `Shared "${post.title}" (${post.category}) in Teach & Learn Exchange: ${post.content.slice(0, 260)}`
    );
    setNominatedBy(currentUserName || 'Peer / Mentor');
    onToast(`Pre-filled nomination for ${post.authorName}. Complete resource details below.`);
  };

  const handleCreateLicenceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const cleanName = studentName.trim();
    const cleanRegion = regionOrSchool.trim();
    const cleanProof = talentProof.trim();
    const cleanBarrier = resourceBarrier.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      onToast('Student full name must be between 2 and 80 characters.');
      return;
    }
    if (cleanRegion.length < 2 || cleanRegion.length > 120) {
      onToast('Please include the student region, city, or school (2–120 chars).');
      return;
    }
    if (cleanProof.length < 15 || cleanProof.length > 1200) {
      onToast('Please describe the student’s talent or project (at least 15 characters).');
      return;
    }
    if (cleanBarrier.length < 10 || cleanBarrier.length > 600) {
      onToast('Please explain the missing resources or financial barrier (at least 10 characters).');
      return;
    }

    setSubmittingLicence(true);
    try {
      const ok = await onSubmitTalentRequest({
        studentName: cleanName,
        regionOrSchool: cleanRegion,
        talentArea,
        talentProof: cleanProof,
        resourceBarrier: cleanBarrier,
        supportTier,
        nominatedBy: nominatedBy.trim().slice(0, 80),
      });
      if (ok) {
        setStudentName('');
        setRegionOrSchool('');
        setTalentProof('');
        setResourceBarrier('');
        setNominatedBy('');
      }
    } finally {
      setSubmittingLicence(false);
    }
  };

  const openOwnerModal = (
    request: TalentLicenceRequestItem,
    decision: 'approved' | 'declined'
  ) => {
    setConfirmModalState({ request, decision });
    setOwnerConfirmedCheckbox(false);
    setOwnerNoteInput(
      decision === 'approved'
        ? `Confirmed by Niraj Mallik (Mallik Group) to support ${request.studentName}'s future learning and innovation journey.`
        : ''
    );
  };

  const handleConfirmOwnerModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmModalState || !isOwnerAdmin) return;
    if (confirmModalState.decision === 'approved' && !ownerConfirmedCheckbox) {
      onToast('Please check the Owner confirmation box before distributing this licence.');
      return;
    }
    setOwnerProcessing(true);
    try {
      const ok = await onOwnerDecision({
        request: confirmModalState.request,
        decision: confirmModalState.decision,
        ownerNote: ownerNoteInput.trim().slice(0, 400),
      });
      if (ok) {
        setConfirmModalState(null);
        setOwnerConfirmedCheckbox(false);
        setOwnerNoteInput('');
      }
    } finally {
      setOwnerProcessing(false);
    }
  };

  return (
    <section className="mt-4 space-y-5">
      {/* Hero Banner */}
      <div className="glass-card rounded-3xl p-5 md:p-7 border border-cyan-500/25 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
              Mutual Mentorship &amp; Opportunity Bridge • Mallik Group
            </span>
            <h2 className="text-xl md:text-2xl font-extrabold text-white">
              Teach Students, Learn From Students &amp; Talent Licence Support
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Every classroom works two ways: share lessons to lift students up, and learn directly from
              brilliant students&apos; own discoveries. When a gifted student lacks a laptop, internet, or
              tuition resources, submit them for a <strong className="text-amber-300">Mallik Group Licence</strong>—all
              licence distributions require direct confirmation from <strong className="text-cyan-300">Niraj Mallik (Owner)</strong> first.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setSectionView('exchange')}
              className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-bold transition flex items-center gap-2 border ${
                sectionView === 'exchange'
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                  : 'bg-slate-900/90 text-slate-200 border-slate-700 hover:border-cyan-500/40'
              }`}
            >
              <i className="fa-solid fa-people-arrows" />
              <span>Teach &amp; Learn Exchange ({teachLearnPosts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSectionView('licences')}
              className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-bold transition flex items-center gap-2 border ${
                sectionView === 'licences'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900/90 text-amber-200 border-amber-500/35 hover:border-amber-400'
              }`}
            >
              <i className="fa-solid fa-award" />
              <span>
                Mallik Group Licences
                {isOwnerAdmin && pendingCount > 0 ? ` (${pendingCount} Pending)` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
              <i className="fa-solid fa-chalkboard-user" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Mentor Lessons</p>
              <p className="text-base font-extrabold text-white tabular-nums">{teachCount} Shared</p>
            </div>
          </div>

          <div className="bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
              <i className="fa-solid fa-lightbulb" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Learned From Students</p>
              <p className="text-base font-extrabold text-white tabular-nums">{learnFromStudentCount} Insights</p>
            </div>
          </div>

          <div className="bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <i className="fa-solid fa-shield-halved" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Owner Licence Gate</p>
              <p className="text-xs font-bold text-amber-200">
                {isOwnerAdmin ? 'Owner Active: Niraj Mallik' : 'Niraj Mallik Confirmation Required'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: MUTUAL TEACH & LEARN EXCHANGE */}
      {sectionView === 'exchange' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Publish Form */}
          <div className="lg:col-span-5 glass-card rounded-3xl p-5 md:p-6 border border-cyan-500/20 space-y-4 self-start">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-handshake-angle text-cyan-400" />
                <span>Share a Lesson or Student Discovery</span>
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Teach a concept clearly—or post a clever solution you learned from a student.
              </p>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExchangeMode('teach_student')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl font-bold border transition text-left ${
                    exchangeMode === 'teach_student'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-chalkboard-user mr-1.5" />
                  Teach Students
                </button>
                <button
                  type="button"
                  onClick={() => setExchangeMode('learn_from_student')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl font-bold border transition text-left ${
                    exchangeMode === 'learn_from_student'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-lightbulb mr-1.5" />
                  Learn From Student
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Subject Category
                </label>
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as StudyCategory)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-cyan-400"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-slate-900">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  {exchangeMode === 'teach_student'
                    ? 'Lesson Title'
                    : 'Student Discovery / Insight Title'}
                </label>
                <input
                  type="text"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  maxLength={140}
                  placeholder={
                    exchangeMode === 'teach_student'
                      ? 'e.g., Visualizing Binary Search in 3 Steps'
                      : 'e.g., A Student Shortcut for Mental Cube Roots'
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  {exchangeMode === 'teach_student'
                    ? 'Clear Explanation for Students'
                    : 'What We Learned From This Student'}
                </label>
                <textarea
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  rows={4}
                  maxLength={1500}
                  placeholder={
                    exchangeMode === 'teach_student'
                      ? 'Explain simply with a practical example...'
                      : 'Describe the student’s idea, local analogy, or clever method so mentors and peers learn too...'
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-cyan-400 resize-y"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Key Takeaway (Optional)
                </label>
                <input
                  type="text"
                  value={postTakeaway}
                  onChange={(e) => setPostTakeaway(e.target.value)}
                  maxLength={280}
                  placeholder="One memorable line learners can carry forward..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-cyan-400"
                />
              </div>

              {isSignedIn ? (
                <button
                  type="submit"
                  disabled={publishingPost}
                  className="w-full min-h-[44px] bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-extrabold rounded-xl transition"
                >
                  {publishingPost
                    ? 'Publishing...'
                    : exchangeMode === 'teach_student'
                    ? 'Publish Lesson to Teach Students'
                    : 'Share Student Wisdom With Community'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full min-h-[44px] bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold rounded-xl transition flex items-center justify-center gap-2"
                >
                  <i className="fa-brands fa-google" />
                  <span>Sign In to Teach &amp; Learn Together</span>
                </button>
              )}
            </form>
          </div>

          {/* Exchange Feed */}
          <div className="lg:col-span-7 glass-card rounded-3xl p-5 md:p-6 border border-slate-700/70 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">Mutual Knowledge Stream</h3>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'teach_student', label: 'Teach Students' },
                  { id: 'learn_from_student', label: 'Learn From Students' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setExchangeFilter(f.id as 'all' | TeachLearnExchangeMode)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      exchangeFilter === f.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {!isSignedIn ? (
              <div className="p-6 rounded-2xl bg-slate-950/75 border border-slate-800 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-300">
                  Sign in with Google to read live Teach &amp; Learn lessons, endorse student breakthroughs, and submit talent nominations.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[42px] px-5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition"
                >
                  Sign in with Google
                </button>
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-950/75 border border-slate-800 text-center space-y-2">
                <p className="text-xs sm:text-sm text-slate-300">
                  No posts in this view yet. Share the first lesson or student discovery on the left!
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {filteredPosts.map((post) => {
                  const isStudentInsight = post.exchangeMode === 'learn_from_student';
                  const canDelete =
                    Boolean(currentUid && post.authorUid === currentUid) || isOwnerAdmin;
                  const endorsed = Boolean(endorsedIds[post.id]);

                  return (
                    <article
                      key={post.id}
                      className={`rounded-2xl p-4 border space-y-2.5 ${
                        isStudentInsight
                          ? 'bg-emerald-950/20 border-emerald-500/35'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                              isStudentInsight
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                            }`}
                          >
                            {isStudentInsight ? 'Learned From Student' : 'Teaching Students'}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {post.category} • {post.board.toUpperCase()}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeletePost(post.id)}
                            className="text-[11px] text-rose-300 hover:text-rose-200 px-2 py-1 rounded-lg bg-rose-950/40"
                            title="Delete post"
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-white">{post.title}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Shared by <span className="text-slate-200 font-semibold">{post.authorName}</span>
                        </p>
                      </div>

                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {post.content}
                      </p>

                      {post.keyTakeaway && (
                        <div className="rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2 text-[11px] text-cyan-200">
                          <span className="font-bold text-cyan-400 mr-1">Takeaway:</span>
                          {post.keyTakeaway}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={endorsed}
                          onClick={async () => {
                            setEndorsedIds((prev) => ({ ...prev, [post.id]: true }));
                            await onEndorsePost(post);
                          }}
                          className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 tabular-nums ${
                            endorsed
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                          }`}
                        >
                          <i className="fa-solid fa-star text-amber-300" />
                          <span>
                            {endorsed ? 'Appreciated' : 'I Learned From This'} ({post.endorsementCount})
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onAskMentorAboutPost(post)}
                          className="min-h-[36px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-[11px] font-bold transition"
                        >
                          <i className="fa-solid fa-brain mr-1" />
                          Explore With AI Mentor
                        </button>

                        {isStudentInsight && (
                          <button
                            type="button"
                            onClick={() => handleNominateFromPost(post)}
                            className="min-h-[36px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold transition"
                          >
                            <i className="fa-solid fa-award mr-1" />
                            Nominate for Mallik Licence
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: MALLIK GROUP TALENT SUPPORT & LICENCE DISTRIBUTION */}
      {sectionView === 'licences' && (
        <div className="space-y-5">
          {/* Mandatory Owner Confirmation Policy Banner */}
          <div className="glass-card rounded-2xl p-4 border border-amber-400/40 bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 flex-shrink-0">
                <i className="fa-solid fa-user-shield" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-white">
                  Mandatory Owner Confirmation Before Licence Distribution
                </p>
                <p className="text-[11px] sm:text-xs text-amber-100/90 mt-0.5">
                  To protect fairness and reach truly deserving under-resourced students, every Mallik Group
                  Support Licence stays pending until confirmed personally by{' '}
                  <strong className="text-amber-300">Niraj Mallik ({OWNER_EMAIL})</strong>.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/40 text-[11px] font-mono text-amber-300 whitespace-nowrap self-start sm:self-center">
              {isOwnerAdmin ? 'Owner Console Unlocked' : 'Owner Approval Gate'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Apply / Nominate Form */}
            <div className="lg:col-span-5 glass-card rounded-3xl p-5 md:p-6 border border-amber-500/25 space-y-4 self-start">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-hand-holding-heart text-amber-400" />
                  <span>Request / Nominate for Mallik Group Licence</span>
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  For exceptionally talented students who lack financial or hardware resources for their future journey.
                </p>
              </div>

              <form onSubmit={handleCreateLicenceRequest} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Talented Student&apos;s Full Name
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    maxLength={80}
                    placeholder="Full name of the student"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Region / School
                    </label>
                    <input
                      type="text"
                      value={regionOrSchool}
                      onChange={(e) => setRegionOrSchool(e.target.value)}
                      maxLength={120}
                      placeholder="e.g., Janakpur, Nepal"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Primary Talent Area
                    </label>
                    <select
                      value={talentArea}
                      onChange={(e) => setTalentArea(e.target.value as TalentArea)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400"
                    >
                      {TALENT_AREAS.map((area) => (
                        <option key={area} value={area} className="bg-slate-900">
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Support Licence Needed
                  </label>
                  <select
                    value={supportTier}
                    onChange={(e) => setSupportTier(e.target.value as MallikSupportTier)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400"
                  >
                    {SUPPORT_TIERS.map((tier) => (
                      <option key={tier} value={tier} className="bg-slate-900">
                        {tier}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Talent Evidence &amp; Future Vision
                  </label>
                  <textarea
                    value={talentProof}
                    onChange={(e) => setTalentProof(e.target.value)}
                    rows={3}
                    maxLength={1200}
                    placeholder="What projects, olympiad skills, coding work, or teaching insights show this student's gift?"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Resource Barrier (Why Support Is Needed)
                  </label>
                  <textarea
                    value={resourceBarrier}
                    onChange={(e) => setResourceBarrier(e.target.value)}
                    rows={2}
                    maxLength={600}
                    placeholder="e.g., Studies on a shared phone, no laptop or family income for exam/software access..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Nominated By (Optional — leave blank if self-applying)
                  </label>
                  <input
                    type="text"
                    value={nominatedBy}
                    onChange={(e) => setNominatedBy(e.target.value)}
                    maxLength={80}
                    placeholder="Teacher, mentor, or peer name"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white outline-none focus:border-amber-400"
                  />
                </div>

                {isSignedIn ? (
                  <button
                    type="submit"
                    disabled={submittingLicence}
                    className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-extrabold rounded-xl transition"
                  >
                    {submittingLicence
                      ? 'Submitting to Owner Queue...'
                      : 'Submit for Niraj Mallik Confirmation'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold rounded-xl transition flex items-center justify-center gap-2"
                  >
                    <i className="fa-brands fa-google" />
                    <span>Sign In to Apply or Nominate</span>
                  </button>
                )}
              </form>
            </div>

            {/* Applications Status & Owner Confirmation Console */}
            <div className="lg:col-span-7 glass-card rounded-3xl p-5 md:p-6 border border-slate-700/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isOwnerAdmin
                      ? 'Owner Licence Confirmation Queue (Niraj Mallik)'
                      : 'Your Talent Support Requests & Licences'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isOwnerAdmin
                      ? 'Review talented, under-resourced students and confirm each Mallik Group Licence before distribution.'
                      : 'Only applications confirmed by Owner Niraj Mallik receive an active Mallik Group Licence.'}
                  </p>
                </div>
                <span className="text-xs font-mono text-amber-300 tabular-nums">
                  {talentRequests.length} Record(s)
                </span>
              </div>

              {!isSignedIn ? (
                <div className="p-6 rounded-2xl bg-slate-950/75 border border-slate-800 text-center space-y-3">
                  <p className="text-xs sm:text-sm text-slate-300">
                    Sign in with Google to submit a talent support application, track Owner confirmation, or access the Owner review console.
                  </p>
                </div>
              ) : talentRequests.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-950/75 border border-slate-800 text-center space-y-2">
                  <p className="text-xs sm:text-sm text-slate-300">
                    {isOwnerAdmin
                      ? 'No student licence requests in the queue yet.'
                      : 'You have not submitted any Mallik Group Licence applications yet.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                  {talentRequests.map((req) => {
                    const isApproved = req.status === 'approved' && req.ownerConfirmed;
                    const isDeclined = req.status === 'declined';

                    return (
                      <div
                        key={req.id}
                        className={`rounded-2xl p-4 border space-y-3 ${
                          isApproved
                            ? 'bg-emerald-950/25 border-emerald-400/45'
                            : isDeclined
                            ? 'bg-rose-950/20 border-rose-500/35'
                            : 'bg-slate-950/85 border-amber-500/30'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-extrabold text-white">
                              {req.studentName}
                            </h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {req.regionOrSchool} • <span className="text-cyan-300">{req.talentArea}</span>
                              {req.nominatedBy ? ` • Nominated by ${req.nominatedBy}` : ''}
                            </p>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider border ${
                              isApproved
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                : isDeclined
                                ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                                : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                            }`}
                          >
                            {isApproved
                              ? 'Owner Confirmed • Licence Active'
                              : isDeclined
                              ? 'Needs More Review'
                              : 'Awaiting Niraj Mallik Confirmation'}
                          </span>
                        </div>

                        <div className="text-xs text-slate-200 space-y-1.5">
                          <p>
                            <span className="text-slate-400 font-semibold">Support Requested: </span>
                            <span className="text-amber-200 font-semibold">{req.supportTier}</span>
                          </p>
                          <p>
                            <span className="text-slate-400 font-semibold">Talent &amp; Work: </span>
                            {req.talentProof}
                          </p>
                          <p>
                            <span className="text-slate-400 font-semibold">Resource Need: </span>
                            {req.resourceBarrier}
                          </p>
                        </div>

                        {/* Issued Mallik Group Licence Card */}
                        {isApproved && req.licenceCode && (
                          <div className="rounded-2xl p-3.5 bg-gradient-to-r from-slate-950 via-emerald-950/50 to-slate-950 border border-emerald-400/50 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <i className="fa-solid fa-certificate text-emerald-300 text-base" />
                                <span className="text-xs font-extrabold text-white tracking-wide">
                                  MALLIK GROUP SUPPORT LICENCE
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(req.licenceCode);
                                  onToast(`Copied licence ${req.licenceCode}`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-mono font-bold transition"
                              >
                                {req.licenceCode} <i className="fa-regular fa-copy ml-1" />
                              </button>
                            </div>
                            <p className="text-[11px] text-emerald-100/90">
                              Confirmed &amp; Authorized by Owner: <strong>Niraj Mallik</strong> ({req.approvedByEmail})
                            </p>
                            {req.ownerConfirmationNote && (
                              <p className="text-[11px] text-slate-200 italic">
                                &ldquo;{req.ownerConfirmationNote}&rdquo;
                              </p>
                            )}
                          </div>
                        )}

                        {isDeclined && req.ownerConfirmationNote && (
                          <div className="rounded-xl p-3 bg-rose-950/40 border border-rose-500/30 text-[11px] text-rose-100">
                            <span className="font-bold">Owner Note: </span>
                            {req.ownerConfirmationNote}
                          </div>
                        )}

                        {/* Owner Action Controls (Niraj Mallik Only) */}
                        {isOwnerAdmin && req.status === 'pending_owner_confirmation' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openOwnerModal(req, 'approved')}
                              className="min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition flex items-center gap-1.5"
                            >
                              <i className="fa-solid fa-shield-halved" />
                              <span>Confirm &amp; Distribute Licence</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openOwnerModal(req, 'declined')}
                              className="min-h-[40px] px-4 rounded-xl bg-slate-800 hover:bg-rose-900/60 border border-slate-700 text-rose-200 font-bold text-xs transition"
                            >
                              Decline / Request Info
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Owner Confirmation Modal */}
      {confirmModalState && isOwnerAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-confirm-title"
        >
          <form
            onSubmit={handleConfirmOwnerModal}
            className="glass-card rounded-3xl p-6 max-w-lg w-full border border-amber-400/50 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase text-amber-300">
                  Owner Verification Gate • {OWNER_EMAIL}
                </span>
                <h3 id="owner-confirm-title" className="text-lg font-extrabold text-white mt-0.5">
                  {confirmModalState.decision === 'approved'
                    ? 'Confirm Mallik Group Licence Distribution'
                    : 'Decline or Request More Information'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalState(null)}
                className="text-slate-400 hover:text-white px-2 py-1"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs space-y-1">
              <p className="text-white font-bold">
                Student: {confirmModalState.request.studentName} ({confirmModalState.request.regionOrSchool})
              </p>
              <p className="text-cyan-300">
                {confirmModalState.request.talentArea} • {confirmModalState.request.supportTier}
              </p>
              <p className="text-slate-300 pt-1">{confirmModalState.request.resourceBarrier}</p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Owner Note for Student
              </label>
              <textarea
                value={ownerNoteInput}
                onChange={(e) => setOwnerNoteInput(e.target.value)}
                rows={3}
                maxLength={400}
                placeholder={
                  confirmModalState.decision === 'approved'
                    ? 'Encouraging message for their future journey...'
                    : 'Kindly explain what additional info or verification is needed...'
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

            {confirmModalState.decision === 'approved' && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-xs text-amber-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ownerConfirmedCheckbox}
                  onChange={(e) => setOwnerConfirmedCheckbox(e.target.checked)}
                  className="mt-0.5 accent-amber-400"
                />
                <span>
                  I confirm as Owner (<strong>Niraj Mallik</strong>) to issue an official{' '}
                  <strong>Mallik Group Support Licence</strong> to{' '}
                  <strong>{confirmModalState.request.studentName}</strong> for their future journey.
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmModalState(null)}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  ownerProcessing ||
                  (confirmModalState.decision === 'approved' && !ownerConfirmedCheckbox)
                }
                className={`min-h-[42px] px-5 rounded-xl text-xs font-extrabold transition disabled:opacity-50 ${
                  confirmModalState.decision === 'approved'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                {ownerProcessing
                  ? 'Processing...'
                  : confirmModalState.decision === 'approved'
                  ? 'Confirm & Issue Licence'
                  : 'Confirm Decision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
