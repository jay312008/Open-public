export type TourTargetId =
  | 'tab_subjects'
  | 'my_subjects_area'
  | 'journey_roadmap_area'
  | 'home_ask_molly'
  | 'home_quiz_challenge'
  | 'home_timetable_card';

export type TourTooltipPosition = 'top' | 'bottom' | 'auto';

export interface TourStepDefinition {
  id: string;
  targetId: TourTargetId;
  targetScreen: string;
  title: string;
  description: string;
  instruction: string;
  preferredPosition: TourTooltipPosition;
  requiresInteraction?: boolean;
  nextLabel?: string;
}

export const PRODUCT_TOUR_STEPS: TourStepDefinition[] = [
  {
    id: 'step-home-hub',
    targetId: 'tab_subjects',
    targetScreen: '/(tabs)',
    title: 'Welcome to your learning hub!',
    description:
      'Your dashboard brings together your study activities, upcoming sessions, and learning progress.',
    instruction: "Let's explore your subjects — tap Subjects or press Next.",
    preferredPosition: 'top',
    requiresInteraction: false,
    nextLabel: 'Explore Subjects',
  },
  {
    id: 'step-my-subjects',
    targetId: 'my_subjects_area',
    targetScreen: '/(tabs)/subjects',
    title: 'These are your subjects!',
    description:
      "Here you'll find the subjects you selected during setup, along with their topics, lessons, and study materials.",
    instruction: 'Tap any subject anytime to open its lessons and practice questions.',
    preferredPosition: 'bottom',
    requiresInteraction: false,
    nextLabel: 'Next: Journey',
  },
  {
    id: 'step-learning-journey',
    targetId: 'journey_roadmap_area',
    targetScreen: '/(tabs)/journey',
    title: 'Your learning journey, organized.',
    description:
      'Follow your structured learning path, monitor your progress, and see what to focus on next.',
    instruction: 'Build or update your exam study plan right from this tab.',
    preferredPosition: 'bottom',
    requiresInteraction: false,
    nextLabel: 'Next: Ask Molly',
  },
  {
    id: 'step-ask-molly',
    targetId: 'home_ask_molly',
    targetScreen: '/(tabs)',
    title: 'Meet Molly, your AI learning companion.',
    description:
      'Ask questions, request step-by-step explanations, practise problems, and get help on difficult topics.',
    instruction: 'Tap Ask Molly anytime to start a real study conversation.',
    preferredPosition: 'bottom',
    requiresInteraction: false,
    nextLabel: 'Next: Quizzes',
  },
  {
    id: 'step-quizzes-challenges',
    targetId: 'home_quiz_challenge',
    targetScreen: '/(tabs)',
    title: "Time to test what you've learned!",
    description:
      'Practise with quizzes and daily challenges tailored to your subjects to strengthen your understanding.',
    instruction: 'Open Quiz Gen whenever you want a quick knowledge check.',
    preferredPosition: 'bottom',
    requiresInteraction: false,
    nextLabel: 'Next: Timetable',
  },
  {
    id: 'step-study-planning',
    targetId: 'home_timetable_card',
    targetScreen: '/(tabs)',
    title: 'Make time for your goals.',
    description:
      'Organize your subjects and build a weekly study routine that fits your schedule.',
    instruction: 'Tap Study Timetable to add sessions and track completion.',
    preferredPosition: 'top',
    requiresInteraction: false,
    nextLabel: 'Finish Tour',
  },
];
