import { ImageSourcePropType } from 'react-native';

export const BrandAssets = {
  appIcon: require('../../assets/images/icon.png') as ImageSourcePropType,
  mascotTransparent: require('../../assets/images/logo-mascot-transparent.png') as ImageSourcePropType,
  logo: require('../../assets/images/logo-brand.png') as ImageSourcePropType,
  splashIcon: require('../../assets/images/splash-icon.png') as ImageSourcePropType,
};

export const HomeCardAssets = {
  subjectsBg: require('../../assets/images/home/subjects_card_bg.jpg') as ImageSourcePropType,
  subjectsFg: require('../../assets/images/home/subjects_card_fg.png') as ImageSourcePropType,
  askMollyBg: require('../../assets/images/home/ask_molly_bg.jpg') as ImageSourcePropType,
  askMollyFg: require('../../assets/images/home/ask_molly_fg.png') as ImageSourcePropType,
  learningJourneyBg: require('../../assets/images/home/learning_journey_bg.jpg') as ImageSourcePropType,
  quizGeneratorBg: require('../../assets/images/home/quiz_generator_bg.jpg') as ImageSourcePropType,
  quizGeneratorFg: require('../../assets/images/home/quiz_generator_fg.png') as ImageSourcePropType,
  imageAnalyzerBg: require('../../assets/images/home/image_analyzer_bg.jpg') as ImageSourcePropType,
  imageAnalyzerFg: require('../../assets/images/home/image_analyzer_fg.png') as ImageSourcePropType,
  bookAnalyzerBg: require('../../assets/images/home/book_analyzer_bg.jpg') as ImageSourcePropType,
  bookAnalyzerFg: require('../../assets/images/home/book_analyzer_fg.png') as ImageSourcePropType,
  studyGroupsBg: require('../../assets/images/home/study_groups_bg.jpg') as ImageSourcePropType,
  studyGroupsFg: require('../../assets/images/home/study_groups_fg.png') as ImageSourcePropType,
  practicalLabBg: require('../../assets/images/home/practical_lab_bg.jpg') as ImageSourcePropType,
  practicalLabFg: require('../../assets/images/home/practical_lab_fg.png') as ImageSourcePropType,
  teacherStudioBg: require('../../assets/images/home/teacher_studio_bg.jpg') as ImageSourcePropType,
  teacherStudioFg: require('../../assets/images/home/teacher_studio_fg.png') as ImageSourcePropType,
  brainplayBg: require('../../assets/images/home/brainplay_bg.jpg') as ImageSourcePropType,
  brainplayFg: require('../../assets/images/home/brainplay_fg.png') as ImageSourcePropType,
  learnstreamBg: require('../../assets/images/home/learnstream_bg.jpg') as ImageSourcePropType,
  learnstreamFg: require('../../assets/images/home/learnstream_fg.png') as ImageSourcePropType,
  academyBg: require('../../assets/images/home/academy_bg.jpg') as ImageSourcePropType,
  academyFg: require('../../assets/images/home/academy_fg.png') as ImageSourcePropType,
};

export const SubjectCardAssets = {
  mathBg: require('../../assets/images/subjects/math_bg.jpg') as ImageSourcePropType,
  scienceBg: require('../../assets/images/subjects/science_bg.jpg') as ImageSourcePropType,
  humanitiesBg: require('../../assets/images/subjects/humanities_bg.jpg') as ImageSourcePropType,
  techBg: require('../../assets/images/subjects/tech_bg.jpg') as ImageSourcePropType,
};

export type CompanionMood = 'default' | 'celebrate' | 'happy' | 'thinking' | 'encourage';

export const CompanionAssets: Record<CompanionId, ImageSourcePropType> = {
  molly: require('../../assets/images/logo-mascot-transparent.png') as ImageSourcePropType,
  leo: require('../../assets/images/companions/leo.png') as ImageSourcePropType,
  pip: require('../../assets/images/companions/pip.png') as ImageSourcePropType,
  zuri: require('../../assets/images/companions/zuri.png') as ImageSourcePropType,
};

export const CompanionReactionAssets: Record<
  CompanionId,
  Partial<Record<CompanionMood, ImageSourcePropType>>
> = {
  molly: {
    default: require('../../assets/images/logo-mascot-transparent.png') as ImageSourcePropType,
    celebrate: require('../../assets/images/companions/molly_celebrate.png') as ImageSourcePropType,
    happy: require('../../assets/images/companions/molly_happy.png') as ImageSourcePropType,
    thinking: require('../../assets/images/companions/molly_thinking.png') as ImageSourcePropType,
    encourage: require('../../assets/images/companions/molly_encourage.png') as ImageSourcePropType,
  },
  leo: {
    default: require('../../assets/images/companions/leo.png') as ImageSourcePropType,
    celebrate: require('../../assets/images/companions/leo_celebrate.png') as ImageSourcePropType,
    happy: require('../../assets/images/companions/leo_happy.png') as ImageSourcePropType,
    thinking: require('../../assets/images/companions/leo_thinking.png') as ImageSourcePropType,
    encourage: require('../../assets/images/companions/leo.png') as ImageSourcePropType,
  },
  pip: {
    default: require('../../assets/images/companions/pip.png') as ImageSourcePropType,
  },
  zuri: {
    default: require('../../assets/images/companions/zuri.png') as ImageSourcePropType,
  },
};

export type CompanionId = 'molly' | 'leo' | 'pip' | 'zuri';

export interface CompanionConfig {
  id: CompanionId;
  name: string;
  subtitle: string;
  accentColor: string;
  bgTint: string;
  emojiFallback: string;
  usesOfficialMascot?: boolean;
  description: string;
  isPremiumEligible?: boolean;
}

export const COMPANION_REGISTRY: CompanionConfig[] = [
  {
    id: 'molly',
    name: 'Molly',
    subtitle: 'Default',
    accentColor: '#52B755',
    bgTint: '#E9F8E5',
    emojiFallback: 'leaf-outline',
    usesOfficialMascot: true,
    description: 'Your friendly, curious LearnyMol study guide with glasses, headphones, and a love for breaking down tough topics.',
  },
  {
    id: 'leo',
    name: 'Leo',
    subtitle: 'Cat Buddy',
    accentColor: '#F59E0B',
    bgTint: '#FEF3C7',
    emojiFallback: 'paw-outline',
    description: 'Calm, focused feline tutor who keeps your exam prep sharp and structured.',
  },
  {
    id: 'pip',
    name: 'Pip',
    subtitle: 'Dog Buddy',
    accentColor: '#FF6B4A',
    bgTint: '#FFEDE8',
    emojiFallback: 'sparkles-outline',
    description: 'Energetic cheerleader who celebrates every streak, star, and quiz milestone.',
  },
  {
    id: 'zuri',
    name: 'Zuri',
    subtitle: 'Robot Pro',
    accentColor: '#3B82F6',
    bgTint: '#DBEAFE',
    emojiFallback: 'hardware-chip-outline',
    description: 'Precision AI companion specialized in STEM formulas, diagrams, and step-by-step proofs.',
    isPremiumEligible: true,
  },
];

export function getCompanionById(id: CompanionId): CompanionConfig {
  return COMPANION_REGISTRY.find((c) => c.id === id) ?? COMPANION_REGISTRY[0];
}

export const MollyPoseAssets = {
  idle: require('../../assets/images/molly/molly_idle.webp') as ImageSourcePropType,
  walk: require('../../assets/images/molly/molly_walk.webp') as ImageSourcePropType,
  run: require('../../assets/images/molly/molly_run.webp') as ImageSourcePropType,
  fly: require('../../assets/images/molly/molly_fly.webp') as ImageSourcePropType,
  happy: require('../../assets/images/molly/molly_happy.webp') as ImageSourcePropType,
  wave: require('../../assets/images/molly/molly_wave.webp') as ImageSourcePropType,
};

export const LeoPoseAssets = {
  idle: require('../../assets/images/companions/leo.png') as ImageSourcePropType,
  happy: require('../../assets/images/companions/leo_happy.png') as ImageSourcePropType,
  celebrate: require('../../assets/images/companions/leo_celebrate.png') as ImageSourcePropType,
  thinking: require('../../assets/images/companions/leo_thinking.png') as ImageSourcePropType,
  run: require('../../assets/images/leo/leo_run.webp') as ImageSourcePropType,
  fly: require('../../assets/images/leo/leo_fly.webp') as ImageSourcePropType,
  wave: require('../../assets/images/leo/leo_wave.webp') as ImageSourcePropType,
};

export const WalletPlanAssets = {
  free: require('../../assets/images/wallet/plan_free.webp') as ImageSourcePropType,
  plus: require('../../assets/images/wallet/plan_plus.webp') as ImageSourcePropType,
  pro: require('../../assets/images/wallet/plan_pro.webp') as ImageSourcePropType,
};

