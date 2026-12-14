import { ImageSourcePropType } from 'react-native';
import { BrainPlayGameId } from './types';

export const BrainPlayArtwork = {
  wordHunt: require('../../assets/images/brainplay/word_hunt.jpg') as ImageSourcePropType,
  wordBuilder: require('../../assets/images/brainplay/word_builder.jpg') as ImageSourcePropType,
  brainRush: require('../../assets/images/brainplay/brain_rush.jpg') as ImageSourcePropType,
  numberQuest: require('../../assets/images/brainplay/number_quest.jpg') as ImageSourcePropType,
  scienceLab: require('../../assets/images/brainplay/science_lab.jpg') as ImageSourcePropType,
  worldExplorer: require('../../assets/images/brainplay/world_explorer.jpg') as ImageSourcePropType,
  equationMaster: require('../../assets/images/brainplay/equation_master.jpg') as ImageSourcePropType,
  geometryChallenge: require('../../assets/images/brainplay/geometry_challenge.jpg') as ImageSourcePropType,
  matchMaster: require('../../assets/images/brainplay/match_master.jpg') as ImageSourcePropType,
  mysterySolver: require('../../assets/images/brainplay/mystery_solver.jpg') as ImageSourcePropType,
};

export const GAME_ARTWORK_MAP: Record<BrainPlayGameId, ImageSourcePropType> = {
  'word-hunt': BrainPlayArtwork.wordHunt,
  'word-builder': BrainPlayArtwork.wordBuilder,
  'brain-rush': BrainPlayArtwork.brainRush,
  'number-quest': BrainPlayArtwork.numberQuest,
  'science-lab': BrainPlayArtwork.scienceLab,
  'world-explorer': BrainPlayArtwork.worldExplorer,
  'equation-master': BrainPlayArtwork.equationMaster,
  'geometry-challenge': BrainPlayArtwork.geometryChallenge,
  'match-master': BrainPlayArtwork.matchMaster,
  'mystery-solver': BrainPlayArtwork.mysterySolver,
  // Stage 3 & 4 upcoming games map to themed art until their individual artwork & modules release
  'math-detective': BrainPlayArtwork.numberQuest,
  'grammar-fix': BrainPlayArtwork.wordBuilder,
  'sentence-master': BrainPlayArtwork.wordHunt,
  'literature-quest': BrainPlayArtwork.wordBuilder,
  'language-switch': BrainPlayArtwork.worldExplorer,
  'body-explorer': BrainPlayArtwork.scienceLab,
  'chemistry-quest': BrainPlayArtwork.scienceLab,
  'physics-builder': BrainPlayArtwork.geometryChallenge,
  'biology-challenge': BrainPlayArtwork.scienceLab,
  'history-timeline': BrainPlayArtwork.worldExplorer,
  'economy-simulator': BrainPlayArtwork.equationMaster,
  'art-studio': BrainPlayArtwork.geometryChallenge,
};
