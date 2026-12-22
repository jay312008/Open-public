import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { getGameById } from '@/brainplay/GameRegistry';
import { GameShell } from '@/brainplay/components/GameShell';
import { BrainPlayGameId, GameComponentProps } from '@/brainplay/types';
import { WordHuntGame } from '@/brainplay/games/WordHuntGame';
import { WordBuilderGame } from '@/brainplay/games/WordBuilderGame';
import { BrainRushGame } from '@/brainplay/games/BrainRushGame';
import { NumberQuestGame } from '@/brainplay/games/NumberQuestGame';
import { ScienceLabGame } from '@/brainplay/games/ScienceLabGame';
import { WorldExplorerGame } from '@/brainplay/games/WorldExplorerGame';
import { EquationMasterGame } from '@/brainplay/games/EquationMasterGame';
import { GeometryChallengeGame } from '@/brainplay/games/GeometryChallengeGame';
import { MysterySolverGame } from '@/brainplay/games/MysterySolverGame';
import { PhysicsBuilderGame } from '@/brainplay/games/PhysicsBuilderGame';
import { ChemistryQuestGame } from '@/brainplay/games/ChemistryQuestGame';
import { BodyExplorerGame } from '@/brainplay/games/BodyExplorerGame';
import { BiologyChallengeGame } from '@/brainplay/games/BiologyChallengeGame';

const GAME_MODULES: Partial<Record<BrainPlayGameId, React.ComponentType<GameComponentProps>>> = {
  'word-hunt': WordHuntGame,
  'word-builder': WordBuilderGame,
  'brain-rush': BrainRushGame,
  'number-quest': NumberQuestGame,
  'science-lab': ScienceLabGame,
  'world-explorer': WorldExplorerGame,
  'equation-master': EquationMasterGame,
  'geometry-challenge': GeometryChallengeGame,
  'mystery-solver': MysterySolverGame,
  'physics-builder': PhysicsBuilderGame,
  'chemistry-quest': ChemistryQuestGame,
  'body-explorer': BodyExplorerGame,
  'biology-challenge': BiologyChallengeGame,
};

export default function BrainPlayGameRoute() {
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const { colors } = useTheme();
  const router = useRouter();

  const game = gameId ? getGameById(gameId) : undefined;
  const GameComponent = game ? GAME_MODULES[game.id] : undefined;

  if (!game || !GameComponent) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.center}>
          <Ionicons name="construct-outline" size={42} color={colors.coral} />
          <Text style={[styles.title, { color: colors.text }]}>
            {game ? `${game.name} is Coming Soon` : 'Game Not Found'}
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {game
              ? 'This game is registered in BrainPlay and scheduled for the next content release.'
              : 'Return to BrainPlay to pick an available educational game.'}
          </Text>
          <AnimatedPressable
            onPress={() => router.back()}
            style={[styles.btn, { backgroundColor: colors.coral }]}
          >
            <Text style={styles.btnText}>Back to BrainPlay</Text>
          </AnimatedPressable>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return <GameShell game={game} GameComponent={GameComponent} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  title: { fontSize: 19, fontWeight: '900', textAlign: 'center' },
  sub: { fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  btn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 14, marginTop: 6 },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
