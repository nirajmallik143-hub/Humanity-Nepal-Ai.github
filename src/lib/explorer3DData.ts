export type ExplorerPartId =
  | 'overview_respiratory'
  | 'nasal_pharynx'
  | 'trachea'
  | 'bronchi'
  | 'lungs'
  | 'alveoli'
  | 'diaphragm';

export type RepoNodeId =
  | 'overview_repo'
  | 'client_shell'
  | 'ai_coaching'
  | 'progress_achievements'
  | 'teach_licences'
  | 'creative_3d'
  | 'express_gemini'
  | 'firebase_rules';

export interface ExplorerPartInfo {
  id: ExplorerPartId;
  title: string;
  subtitle: string;
  accentHex: string;
  summary: string;
  fullExplanation: string[];
  keyFacts: Array<{ label: string; value: string }>;
}

export interface RepoNodeInfo {
  id: RepoNodeId;
  title: string;
  path: string;
  tier: 'Frontend' | 'Studio' | 'Backend' | 'Database & Security' | 'Overview';
  accentHex: string;
  summary: string;
  fullExplanation: string[];
  connections: string[];
}

export const RESPIRATORY_PARTS: ExplorerPartInfo[] = [
  {
    id: 'overview_respiratory',
    title: 'Human Respiratory System — Full Overview',
    subtitle: 'Ventilation, Gas Exchange (O₂ / CO₂) & Cellular Respiration',
    accentHex: '#38BDF8',
    summary:
      'The respiratory system supplies oxygen (O₂) to the blood for cellular energy (ATP) and removes waste carbon dioxide (CO₂) from the body.',
    fullExplanation: [
      '1. Inhalation (Inspiration): The diaphragm contracts and flattens downward while external intercostal muscles lift the ribcage up and out. Thoracic volume increases, dropping intrapulmonary pressure below atmospheric pressure so air rushes into the nose and down the trachea.',
      '2. Air Conditioning & Conduction: As air travels through the nasal cavity, pharynx, larynx, trachea, and bronchial tree, it is warmed to body temperature, humidified, and filtered of dust and microbes by mucus and cilia.',
      '3. Gas Exchange in Alveoli: Inside ~300–500 million microscopic alveoli, oxygen diffuses across a razor-thin (~0.5 μm) alveolar-capillary membrane into hemoglobin inside red blood cells, while CO₂ diffuses out from blood into the alveolar air.',
      '4. Exhalation (Expiration): The diaphragm relaxes back into a dome shape, elastic lung tissue recoils, thoracic volume shrinks, pressure rises above atmospheric pressure, and CO₂-rich air exits smoothly.',
    ],
    keyFacts: [
      { label: 'Resting Rate', value: '12–18 breaths/min' },
      { label: 'Alveoli Count', value: '~300–500 million' },
      { label: 'Gas Exchange Area', value: '~70 m²' },
    ],
  },
  {
    id: 'nasal_pharynx',
    title: 'Nasal Cavity, Pharynx & Larynx',
    subtitle: 'Upper Airway Conditioning & Voice Box',
    accentHex: '#60A5FA',
    summary:
      'Filters, warms, and humidifies incoming air before directing it safely past the vocal cords into the windpipe.',
    fullExplanation: [
      'Nasal Cavity: Richly vascularized mucosa warms cold air, goblet cells add moisture, and nasal hairs plus microscopic cilia trap dust, pollen, and pathogens.',
      'Pharynx (Throat): Shared muscular passageway connecting the nasal/oral cavities to the larynx and esophagus.',
      'Larynx (Voice Box): Cartilaginous housing containing the vocal folds and epiglottis—a protective leaf-shaped flap that closes over the airway whenever you swallow food or water.',
    ],
    keyFacts: [
      { label: 'Primary Role', value: 'Warm, filter & humidify' },
      { label: 'Protection', value: 'Epiglottis reflex' },
      { label: 'Sound', value: 'Vocal fold vibration' },
    ],
  },
  {
    id: 'trachea',
    title: 'Trachea (Windpipe)',
    subtitle: 'Cartilage-Reinforced Airway Conduit',
    accentHex: '#22D3EE',
    summary:
      'A flexible ~11 cm tube supported by 16–20 C-shaped hyaline cartilage rings so the airway never collapses during breathing.',
    fullExplanation: [
      'C-Shaped Hyaline Cartilage Rings: Keep the trachea permanently open even under negative suction pressure during deep inhalation, while the open posterior gap allows the esophagus behind it to expand during swallowing.',
      'Mucociliary Escalator: Lined with ciliated pseudostratified columnar epithelium that sweeps trapped particles upward toward the throat to keep the lower lungs sterile.',
      'Carina: At its lower end (around thoracic vertebra T4–T5), the trachea splits into the left and right primary bronchi.',
    ],
    keyFacts: [
      { label: 'Length', value: '~10–12 cm' },
      { label: 'Support', value: '16–20 C-rings' },
      { label: 'Bifurcation', value: 'Carina (T4–T5)' },
    ],
  },
  {
    id: 'bronchi',
    title: 'Bronchi & Bronchioles',
    subtitle: 'Conducting Tree Into Both Lungs',
    accentHex: '#34D399',
    summary:
      'Branching airways that divide ~23 generations from primary bronchi down to terminal bronchioles leading into alveolar sacs.',
    fullExplanation: [
      'Primary Bronchi: The right primary bronchus is wider, shorter, and more vertical than the left; each enters a lung at the hilum.',
      'Lobar & Segmental Bronchi: Divide to serve each lobe (3 lobes in the right lung, 2 lobes in the left lung).',
      'Bronchioles: Smaller airways (<1 mm) lacking cartilage rings and wrapped in smooth muscle, allowing autonomic dilation (sympathetic) or constriction (parasympathetic) to regulate airflow resistance.',
    ],
    keyFacts: [
      { label: 'Branching', value: '~23 generations' },
      { label: 'Right Bronchus', value: 'Wider & steeper' },
      { label: 'Regulation', value: 'Smooth muscle tone' },
    ],
  },
  {
    id: 'lungs',
    title: 'Right & Left Lungs (Pleural Sacs)',
    subtitle: 'Spongy Elastic Gas-Exchange Organs',
    accentHex: '#F472B6',
    summary:
      'Paired elastic thoracic organs wrapped in a double-layered pleural membrane with friction-free pleural fluid.',
    fullExplanation: [
      'Right Lung (3 Lobes): Superior, middle, and inferior lobes separated by horizontal and oblique fissures—slightly larger overall.',
      'Left Lung (2 Lobes): Superior and inferior lobes featuring the cardiac notch, an indentation providing room for the heart’s apex.',
      'Pleural Membrane: Visceral pleura clings to the lung surface and parietal pleura lines the chest wall; negative pressure inside the pleural cavity keeps the lungs inflated against the ribcage.',
    ],
    keyFacts: [
      { label: 'Right Lung', value: '3 lobes' },
      { label: 'Left Lung', value: '2 lobes + cardiac notch' },
      { label: 'Total Capacity', value: '~5.8–6.0 Liters' },
    ],
  },
  {
    id: 'alveoli',
    title: 'Alveoli & Capillary Network',
    subtitle: 'Microscopic O₂ / CO₂ Diffusion Chambers',
    accentHex: '#FBBF24',
    summary:
      'Grape-like thin-walled air sacs surrounded by pulmonary capillaries where oxygen enters blood and carbon dioxide leaves.',
    fullExplanation: [
      'Fick’s Law of Diffusion: Gas exchange is ultra-fast because alveoli provide ~70 m² of surface area across a membrane only one cell thick (~0.5 μm), driven by partial pressure gradients (PO₂ ~104 mmHg in alveoli vs ~40 mmHg in venous blood).',
      'Type I & Type II Pneumocytes: Thin Type I cells form the diffusion wall, while Type II cells secrete pulmonary surfactant to reduce surface tension and prevent alveoli from collapsing on exhalation.',
      'Alveolar Macrophages: Patrol the air sacs to clear any microscopic dust or bacteria that slipped past upper airway filters.',
    ],
    keyFacts: [
      { label: 'Wall Thickness', value: '~0.5 μm' },
      { label: 'Surfactant', value: 'Prevents collapse' },
      { label: 'Exchange', value: 'O₂ in, CO₂ out' },
    ],
  },
  {
    id: 'diaphragm',
    title: 'Diaphragm (Primary Breathing Muscle)',
    subtitle: 'Dome-Shaped Thoracic Floor',
    accentHex: '#A78BFA',
    summary:
      'A dome-shaped skeletal muscle sheet separating thorax and abdomen; drives ~75% of quiet breathing volume changes.',
    fullExplanation: [
      'Boyle’s Law in Action (P₁V₁ = P₂V₂): When the phrenic nerve (C3–C5) stimulates the diaphragm, it contracts and flattens downward by 1–10 cm. Expanding chest volume lowers alveolar pressure (~ −1 to −2 mmHg), pulling air inward.',
      'Relaxation & Recoil: During quiet exhalation, the diaphragm relaxes upward into its dome shape while elastic fibers in the lungs recoil passively, gently pushing air out.',
      'Deep & Forced Breathing: Assisted by external/internal intercostals and abdominal muscles during exercise, singing, or coughing.',
    ],
    keyFacts: [
      { label: 'Innervation', value: 'Phrenic nerve (C3–C5)' },
      { label: 'Physics Law', value: 'Boyle’s Law (P ∝ 1/V)' },
      { label: 'Contribution', value: '~75% quiet ventilation' },
    ],
  },
];

export const REPO_NODES: RepoNodeInfo[] = [
  {
    id: 'overview_repo',
    title: 'Sikshya Global AI — Repository Architecture',
    path: 'workspace root (React 19 + Vite + Express + Gemini + Firebase)',
    tier: 'Overview',
    accentHex: '#00D4FF',
    summary:
      'Full-stack educational platform built around a modular React frontend, a resilient Express/Gemini AI proxy backend, and Firebase Auth + Firestore with hardened security rules.',
    fullExplanation: [
      'Architecture Overview: Sikshya Global AI runs on a single Express server (server.ts) on port 3000 that serves both the Vite/React SPA and secure /api/* endpoints for Gemini AI tutoring, flashcards, creative media, and transcription.',
      'Modular Frontend (src/): Organized into App.tsx (tab orchestration, auth, Firestore listeners) plus focused studio components for Progress Analytics, Teach & Licences, Flashcards, Quantum EMAX Arena, Creative Studio, Learning Hubs Map, and 3D Explorer.',
      'Zero-Trust Persistence: User profiles, progress logs, achievements, flashcard decks, Teach & Learn posts, and Owner-confirmed Mallik Group Licence records are stored in Cloud Firestore and protected by validated schemas (firebase-blueprint.json & firestore.rules).',
    ],
    connections: ['src/App.tsx', 'server.ts', 'firestore.rules', 'src/components/*'],
  },
  {
    id: 'client_shell',
    title: 'Core SPA Shell & Localization',
    path: 'src/App.tsx • src/translations.ts • src/types/app.ts',
    tier: 'Frontend',
    accentHex: '#38BDF8',
    summary:
      'Manages Google Authentication, 11-language UI localization, curriculum selection, navigation tabs, and real-time Firestore state synchronization.',
    fullExplanation: [
      'State & Auth Hydration: Connects Firebase Auth (onAuthStateChanged) to real-time onSnapshot listeners for user profiles, study streaks, EMAX levels, flashcards, alarms, and community hubs.',
      'Global Accessibility: Supports 11 languages, custom virtual script keyboards, voice input/output, and mobile-first responsive glassmorphic styling.',
      'Resilient Networking (src/lib/safeFetchJson.ts): Compresses uploaded homework images client-side and parses API JSON safely with automatic friendly recovery messages and one-tap Retry.',
    ],
    connections: ['src/lib/firebase.ts', 'src/lib/safeFetchJson.ts', 'server.ts'],
  },
  {
    id: 'ai_coaching',
    title: 'AI Mentor & Flashcard Studio',
    path: 'src/components/FlashcardStudio.tsx • src/components/FormattedMessageText.tsx',
    tier: 'Studio',
    accentHex: '#818CF8',
    summary:
      'Warm, curriculum-aware AI tutoring chat with multimodal homework scanning, pacing modes, and interactive 3D-flip flashcard deck generation.',
    fullExplanation: [
      'Personal Mentor Pacing: Supports Explain Simply, Step-by-step, Like I’m 12, and Exam-ready modes adapted to Nepal CDC, NEB, Cambridge, IB, or CBSE curricula.',
      'Flashcard Generator: Distills active coaching conversations into structured Q&A/hint flashcard decks stored in Firestore under users/{uid}/flashcardDecks with interactive flip-to-test memory mode.',
      'Clean Multilingual Formatting: FormattedMessageText parses headings, lists, and inline code cleanly across scripts without raw HTML injection.',
    ],
    connections: ['/api/gemini/generate', '/api/gemini/flashcards', 'users/{uid}/flashcardDecks'],
  },
  {
    id: 'progress_achievements',
    title: 'Progress Analytics, Goals & Achievements',
    path: 'src/components/ProgressDashboard.tsx • src/lib/achievements.ts',
    tier: 'Studio',
    accentHex: '#34D399',
    summary:
      'Tracks 14-day study streaks, EMAX level progression with celebratory confetti, topic category donut chart, Daily Study Goals, and 8 milestone achievement badges.',
    fullExplanation: [
      'Visual Growth Charts: Renders a 14-day activity bar chart, cumulative EMAX SVG area progression curve, and topic category breakdown donut chart.',
      'Daily Study Goals: Lets students set preset or custom minute targets (5–480 min) with a live progress bar plus automatic time credits from coaching, flashcards, and Pomodoro sessions.',
      'Achievements System: Evaluates and persists 8 milestone badges including Early Bird (morning study), Deep Focus (long sessions/Pomodoro), Goal Getter, Steady Flame, Memory Master, and EMAX Rising Star.',
    ],
    connections: ['users/{uid}', 'users/{uid}/progressLogs'],
  },
  {
    id: 'teach_licences',
    title: 'Teach & Learn + Mallik Group Licences',
    path: 'src/components/TeachLearnLicenceHub.tsx',
    tier: 'Studio',
    accentHex: '#FBBF24',
    summary:
      'Two-way Teach Students / Learn From Students knowledge exchange paired with Owner-confirmed Mallik Group Support Licence distribution.',
    fullExplanation: [
      'Mutual Exchange (/teachLearnPosts): Mentors share lessons for students, while students publish discoveries that mentors learn from and endorse.',
      'Talent Support Bridge (/talentLicenceRequests): Gifted students lacking laptops, internet, or tuition resources can apply or be nominated for a Mallik Group Support Licence.',
      'Owner Confirmation Gate: Every request starts as pending_owner_confirmation and can ONLY be approved and issued a licence code (MG-LIC-YYYY-XXXXXX) after verified Owner Niraj Mallik (nirajmallik143@gmail.com) confirms in the review modal.',
    ],
    connections: ['/teachLearnPosts/{postId}', '/talentLicenceRequests/{requestId}'],
  },
  {
    id: 'creative_3d',
    title: 'Quantum Arena, Maps, Studio & 3D View',
    path: 'QuantumGameArena.tsx • GlobalLearningMap.tsx • CreativeMediaStudio.tsx • Background3DView.tsx • Interactive3DExplorer.tsx',
    tier: 'Studio',
    accentHex: '#F472B6',
    summary:
      'Interactive Three.js 3D Respiratory & Repository Explorer, Quantum Circuit EMAX simulator, Google Maps Global Learning Hubs, and Creative Media Studio.',
    fullExplanation: [
      'Interactive 3D Explorer (Three.js): Real-time WebGL scenes with RoomEnvironment reflections, PBR materials, raycasted part selection, breathing kinematics, and collapsible Full Explanation dock.',
      'Quantum EMAX Arena: Gamified qubit gate puzzle board that awards EMAX points and updates cumulative mastery.',
      'Maps & Creative Studio: Google Maps hub discovery plus AI illustration, speech-to-text transcription, and audio synthesis tools.',
    ],
    connections: ['/api/gemini/image', '/api/gemini/transcribe', 'users/{uid}/savedHubs'],
  },
  {
    id: 'express_gemini',
    title: 'Express Server & Gemini AI Proxy',
    path: 'server.ts',
    tier: 'Backend',
    accentHex: '#A78BFA',
    summary:
      'Server-side Node/Express gateway keeping GEMINI_API_KEY private, applying retry/backoff, and returning strict JSON responses on all /api/* routes.',
    fullExplanation: [
      'API Key Isolation: Keeps process.env.GEMINI_API_KEY strictly on the server so secrets never reach browser bundles.',
      'Automatic Retry & Error Normalization: withGeminiRetry handles transient 429/502/503/timeout responses with exponential backoff, while formatGeminiError converts raw API errors into warm, student-friendly messages.',
      'Strict JSON API Guards: Catch-all 404/500 middleware on /api/* ensures the client never receives unexpected HTML pages instead of JSON.',
    ],
    connections: ['@google/genai', 'src/App.tsx', 'FlashcardStudio.tsx'],
  },
  {
    id: 'firebase_rules',
    title: 'Firebase Auth, Blueprint & Security Rules',
    path: 'src/lib/firebase.ts • firebase-blueprint.json • firestore.rules',
    tier: 'Database & Security',
    accentHex: '#FB7185',
    summary:
      'Enforces verified Google sign-in, strict field schemas, private owner-only subcollections, and verified-email Owner Admin authorization.',
    fullExplanation: [
      'Zero-Trust Default Deny: Root match /{document=**} denies all unauthenticated or unspecified access by default.',
      'Eight-Pillar Schema Validation: Every collection validates required/allowed keys (hasAll + hasOnly), string lengths, integer bounds, regex IDs, and server request.time timestamps.',
      'Owner Admin Guard: isOwnerAdmin() requires both email_verified == true and token.email == nirajmallik143@gmail.com before any Mallik Group Licence can transition from pending to approved.',
    ],
    connections: ['Cloud Firestore', 'Firebase Auth', 'src/App.tsx'],
  },
];
