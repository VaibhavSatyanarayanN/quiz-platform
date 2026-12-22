export interface HeroSwatch {
  id: string;
  label: string;
  href: string;
  bg: string;
  ink: string;
}

export interface WorkflowStage {
  id: string;
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  tileBg: string;
  sizeClass: 'small' | 'medium' | 'large';
}

export interface CapabilityRow {
  id: string;
  title: string;
  points: string[];
  image: string;
  imageAlt: string;
  width: number;
  height: number;
}

export interface CustomPlanPreset {
  id: string;
  label: string;
  summary: string;
}

export const CUSTOM_PLAN_EMAIL =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_CUSTOM_PLAN_EMAIL?.trim()) ||
  'sales@inquizia.ai';

export const CUSTOM_PLAN_PRESETS: CustomPlanPreset[] = [
  {
    id: '2000-5000',
    label: '2,000–5,000 seats',
    summary: '2,000–5,000 active students across multiple coaching batches',
  },
  {
    id: 'multi-branch',
    label: 'Multi-branch',
    summary: '5,000+ students across multiple institute branches',
  },
  {
    id: 'high-ai',
    label: '600+ AI runs',
    summary: 'high-volume monthly AI quiz generation and dedicated quotas',
  },
];

export function buildCustomPlanMailtoUrl(preset: CustomPlanPreset): string {
  const subject = `Inquizia AI Custom Plan Inquiry — ${preset.label}`;
  const body = [
    'Hi Inquizia AI team,',
    '',
    `We would like to discuss a custom plan for ${preset.summary}.`,
    '',
    'Institute / School Name:',
    'City & Number of Branches:',
    'Estimated Students:',
    'Estimated Monthly AI Runs:',
    'Preferred Billing (Annual NEFT / UPI / GST Invoice):',
    'Contact Phone / WhatsApp:',
    '',
    'Thank you!',
  ].join('\n');

  return `mailto:${CUSTOM_PLAN_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export interface LandingPlan {
  code: string;
  name: string;
  price: string;
  interval: string;
  highlights: string[];
  ctaLabel: string;
  tileBg: string;
  tileInk: string;
  stripBg: string;
  stripInk: string;
  stepHeight: 'step1' | 'step2' | 'step3' | 'step4';
}

export interface TopUpPack {
  name: string;
  price: string;
  note: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export const HERO_SWATCHES: HeroSwatch[] = [
  {
    id: 'workflow',
    label: 'How it works',
    href: '#workflow',
    bg: '#f4f6f7',
    ink: '#111619',
  },
  {
    id: 'live-paper',
    label: 'Live paper',
    href: '#live-paper',
    bg: '#d2e4e9',
    ink: '#0f2329',
  },
  {
    id: 'features',
    label: 'Capabilities',
    href: '#features',
    bg: '#e6dfd1',
    ink: '#171614',
  },
  {
    id: 'pricing',
    label: 'Rupee plans',
    href: '#pricing',
    bg: '#183f4b',
    ink: '#f4f6f7',
  },
  {
    id: 'faq',
    label: 'Questions',
    href: '#faq',
    bg: '#111619',
    ink: '#f4f6f7',
  },
];

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'drafted',
    title: 'Drafted',
    summary:
      'Enter a title, paste chapter notes, or upload a syllabus PDF. Pick Single Choice, Multiple Choice, or True/False and review every question before it publishes.',
    image: '/images/landing/stage-drafted.jpg',
    imageAlt:
      'Open mathematics notebook with geometric curves, metal pen, and cloth-bound books in window light',
    width: 960,
    height: 1280,
    tileBg: '#d2e4e9',
    sizeClass: 'small',
  },
  {
    id: 'delivered',
    title: 'Delivered',
    summary:
      'Launch a 6-digit live classroom PIN or assign a server-timed exam built for Android phones, with offline answer queueing on weak mobile connections.',
    image: '/images/landing/stage-delivered.jpg',
    imageAlt:
      'Students seated at sunlit oak classroom desks completing a timed mobile assessment on smartphones',
    width: 960,
    height: 1280,
    tileBg: '#dfd5c3',
    sizeClass: 'medium',
  },
  {
    id: 'graded',
    title: 'Graded',
    summary:
      'Compute exact marks with +4 / -1 negative marking, inspect question-level accuracy across batches, and send English or Hindi scorecards straight to parents on WhatsApp.',
    image: '/images/landing/stage-graded.jpg',
    imageAlt:
      'Indian educator reviewing graded test sheets beside a tablet at an oak studio desk against a slate-teal wall',
    width: 960,
    height: 1280,
    tileBg: '#183f4b',
    sizeClass: 'large',
  },
];

export const CAPABILITY_ROWS: CapabilityRow[] = [
  {
    id: 'live-pin-exams',
    title: 'Live 6-digit PIN exams',
    points: [
      'Project one 6-digit classroom PIN so students join straight from any mobile browser',
      'Run teacher-paced accuracy checks or self-paced leaderboard sprints',
      'Queue answers locally when weak 4G drops so student progress never disappears',
      'Zero app store downloads required on budget Android handsets',
    ],
    image: '/images/landing/feature-live-classroom.jpg',
    imageAlt:
      'Educator leading an interactive live quiz session in a sunlit classroom while students respond on phones and tablets',
    width: 1280,
    height: 960,
  },
  {
    id: 'csv-and-whatsapp',
    title: 'Batch CSV and WhatsApp',
    points: [
      'Import an entire coaching batch from one CSV with roll numbers and parent phones',
      'Generate formatted English or Hindi scorecards with +4 / -1 deductions included',
      'Open individualized parent WhatsApp links in one click or export a broadcast sheet',
      'Keep every branch, teacher, and classroom strictly isolated by organization',
    ],
    image: '/images/landing/feature-parent-whatsapp.jpg',
    imageAlt:
      'Parent and teenage student smiling together at a sunlit oak table while checking a quiz result on a smartphone',
    width: 1280,
    height: 960,
  },
  {
    id: 'print-and-proctor',
    title: 'Print papers and proctoring',
    points: [
      'Export clean A4 printable question papers for Sunday offline coaching tests',
      'Include student header lines and optional answer keys for invigilators',
      'Track tab switches during remote exams and lock answer keys on the server',
      'Freeze published quiz versions so every historical attempt stays verifiable',
    ],
    image: '/images/landing/feature-print-exam.jpg',
    imageAlt:
      'Overhead view of cream ruled exam booklets, brushed steel pencil, brass ruler, and matte lamp on a slate-teal desk',
    width: 1280,
    height: 960,
  },
  {
    id: 'flashcards-and-revision',
    title: 'Flashcards and revision decks',
    points: [
      'Turn any published quiz or chapter notes into flip flashcard decks for revision',
      'Assign short reading passages alongside weekly mock tests in the same classroom',
      'Render KaTeX physics formulas and native Devanagari Hindi across every mode',
      'Inspect question-level accuracy across batches to pinpoint weak chapters fast',
    ],
    image: '/images/landing/feature-study-flashcards.jpg',
    imageAlt:
      'Blank textured cream study flashcards beside an open linen notebook, steel pen, and dark-teal mug on a sunlit oak desk',
    width: 1280,
    height: 960,
  },
];

export const LANDING_PLANS: LandingPlan[] = [
  {
    code: 'free_trial',
    name: 'Free Trial',
    price: '₹0',
    interval: '14-day pilot',
    highlights: [
      '30 student seats, 2 teachers',
      '10 AI quiz generations per month',
      'Negative marking, KaTeX math, Hindi AI',
      'Live 6-digit PIN rooms and CSV import',
    ],
    ctaLabel: 'Start free pilot',
    tileBg: '#f4f6f7',
    tileInk: '#111619',
    stripBg: '#dde5e8',
    stripInk: '#111619',
    stepHeight: 'step1',
  },
  {
    code: 'starter',
    name: 'Starter',
    price: '₹1,499',
    interval: 'per month',
    highlights: [
      '150 student seats, 5 teachers',
      '50 AI quiz generations per month',
      'Tab-switch proctoring and telemetry',
      'WhatsApp parent result links (EN / HI)',
      'Printable A4 papers and flashcards',
    ],
    ctaLabel: 'Choose Starter',
    tileBg: '#d2e4e9',
    tileInk: '#0f2329',
    stripBg: '#b8d3db',
    stripInk: '#0f2329',
    stepHeight: 'step2',
  },
  {
    code: 'institute',
    name: 'Institute',
    price: '₹3,999',
    interval: 'per month',
    highlights: [
      '600 student seats, 20 teachers',
      '200 AI quiz generations per month',
      'Full JEE, NEET, and SSC negative marking',
      'Multi-batch classrooms and CSV onboarding',
      'Question-level difficulty analytics',
      'Priority support and Razorpay GST billing',
    ],
    ctaLabel: 'Choose Institute',
    tileBg: '#d5e4d6',
    tileInk: '#122116',
    stripBg: '#bbd3bd',
    stripInk: '#122116',
    stepHeight: 'step3',
  },
  {
    code: 'pro',
    name: 'Pro Academy',
    price: '₹7,999',
    interval: 'per month',
    highlights: [
      '2,000 student seats, 60 teachers',
      '600 AI quiz generations per month',
      'Multi-branch organization workspaces',
      'Custom branding for test series',
      'Strict proctoring and audit logs',
      'Rollover AI credit packs anytime',
      'Dedicated onboarding support',
    ],
    ctaLabel: 'Choose Pro Academy',
    tileBg: '#e6dfd1',
    tileInk: '#171614',
    stripBg: '#d3c8b2',
    stripInk: '#171614',
    stepHeight: 'step4',
  },
];

export const TOPUP_PACKS: TopUpPack[] = [
  { name: '+100 AI runs', price: '₹499', note: 'One-time, never expires' },
  { name: '+300 AI runs', price: '₹1,199', note: 'Pre-board and JEE sprints' },
  { name: '+1,000 AI runs', price: '₹2,999', note: 'Multi-batch question banks' },
];

export const LANDING_FAQS: FaqEntry[] = [
  {
    id: 'math-hindi',
    question: 'Does it support JEE math and Hindi?',
    answer:
      'Yes. Both the manual editor and the multi-agent AI Question Studio render KaTeX formulas for physics, chemistry, and calculus alongside native Devanagari Hindi and regional-language scripts, with custom positive and negative marks per question.',
  },
  {
    id: 'android-network',
    question: 'What if mobile data drops mid-test?',
    answer:
      'Answers are queued locally on the student phone and automatically synced as soon as signal returns. Countdowns stay anchored to the server deadline so refreshing or briefly losing 4G never wipes progress or lets the clock drift.',
  },
  {
    id: 'ai-exhausted',
    question: 'What if monthly AI runs finish early?',
    answer:
      'You never get locked out of exam delivery or manual authoring. Add a rollover AI credit pack (+100 runs for ₹499, +300 for ₹1,199, or +1,000 for ₹2,999) straight from Billing, or request a Custom Enterprise quota configured by your platform admin.',
  },
  {
    id: 'live-join',
    question: 'Do students need to install an app?',
    answer:
      'No app store download is needed. Open the 6-digit PIN lobby on your projector, and students open /live on any Android phone browser, enter the PIN and their name, and answer in real time. They can also install the lightweight PWA directly from Chrome.',
  },
  {
    id: 'whatsapp-parents',
    question: 'How do parents get WhatsApp results?',
    answer:
      'When you bulk-import students via CSV with parent phone numbers, Inquizia AI generates formatted English or Hindi score reports including total marks, correct/wrong counts, and negative-marking deductions ready to send via WhatsApp or export as a broadcast CSV.',
  },
];
