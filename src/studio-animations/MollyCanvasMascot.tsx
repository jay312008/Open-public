import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { LeoPoseAssets, MollyRigAssets } from '@/constants/assets';
import type { MascotState } from './mollyCanvasEngine';

export const MASCOT_STATES: MascotState[] = ['walk', 'run', 'fly', 'happy', 'wave'];

export interface MollyCanvasMascotProps {
  character?: 'molly' | 'leo';
  size?: number;
  initialState?: MascotState;
  state?: MascotState;
  showControls?: boolean;
  tapToCycle?: boolean;
  onStateChange?: (next: MascotState) => void;
}

/**
 * Helper: renders a modular rig limb locked at its rounded ball-joint pivot (px, py)
 * inside a normalized 300x360 rig coordinate box, scaled cleanly to `size`.
 * Uses React Native translate-to-pivot -> rotate -> translate-back so limbs NEVER detach!
 */
function RigBone({
  source,
  scale,
  px,
  py,
  offsetX,
  offsetY,
  width,
  height,
  rotateDeg,
  extraTranslateY,
  flipX = false,
}: {
  source: any;
  scale: number;
  px: number;
  py: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  rotateDeg: Animated.AnimatedInterpolation<string> | string;
  extraTranslateY?: Animated.Value | Animated.AnimatedInterpolation<number>;
  flipX?: boolean;
}) {
  const w = width * scale;
  const h = height * scale;
  // Pivot point relative to the image's center (RN rotates around element center)
  const pivotFromCenterX = (-offsetX - width / 2) * scale;
  const pivotFromCenterY = (-offsetY - height / 2) * scale;

  const left = (px + offsetX) * scale;
  const top = (py + offsetY) * scale;

  const transforms: any[] = [];
  if (extraTranslateY) transforms.push({ translateY: extraTranslateY });
  transforms.push({ translateX: pivotFromCenterX });
  transforms.push({ translateY: pivotFromCenterY });
  transforms.push({ rotate: rotateDeg });
  transforms.push({ translateX: -pivotFromCenterX });
  transforms.push({ translateY: -pivotFromCenterY });
  if (flipX) transforms.push({ scaleX: -1 });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: w,
        height: h,
        transform: transforms,
      }}
    >
      <Image source={source} resizeMode="contain" style={{ width: w, height: h }} />
    </Animated.View>
  );
}

/**
 * Studio-grade Modular Puppet Rig Mascot built with the `pro-svg-and-2d-animation`
 * Spine2D 8-layer cutout method (tail, backpack, depth-shaded back arm & leg,
 * front leg, torso, head, front arm) with locked ball-joint pivots, damped spring
 * pop, smooth state choreography (Walk, Run, Fly, Happy, Wave), and cursor parallax.
 */
export function MollyCanvasMascot({
  character = 'molly',
  size = 128,
  initialState = 'wave',
  state: controlledState,
  showControls = false,
  tapToCycle = true,
  onStateChange,
}: MollyCanvasMascotProps) {
  const { colors } = useTheme();
  const [internalState, setInternalState] = useState<MascotState>(initialState);
  const activeState = controlledState ?? internalState;

  // Master cycle value (0 -> 1 looping smoothly)
  const cycle = useRef(new Animated.Value(0)).current;
  // Spring pop on state switch or tap
  const popScaleY = useRef(new Animated.Value(1)).current;
  const popScaleX = useRef(new Animated.Value(1)).current;
  // Cursor tracking parallax on Web
  const ptrX = useRef(new Animated.Value(0)).current;
  const ptrY = useRef(new Animated.Value(0)).current;

  const triggerSpringPop = () => {
    popScaleY.setValue(0.84);
    popScaleX.setValue(1.16);
    Animated.parallel([
      Animated.spring(popScaleY, { toValue: 1, friction: 4, tension: 150, useNativeDriver: true }),
      Animated.spring(popScaleX, { toValue: 1, friction: 4, tension: 150, useNativeDriver: true }),
    ]).start();
  };

  useEffect(() => {
    triggerSpringPop();
    cycle.stopAnimation();
    cycle.setValue(0);

    const duration =
      activeState === 'run'
        ? 560
        : activeState === 'walk'
          ? 880
          : activeState === 'happy'
            ? 740
            : activeState === 'fly'
              ? 1350
              : 1450; // wave

    const loop = Animated.loop(
      Animated.timing(cycle, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [activeState, cycle]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 8;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 5;
      ptrX.setValue(nx);
      ptrY.setValue(ny);
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [ptrX, ptrY]);

  const selectState = (next: MascotState) => {
    if (controlledState === undefined) setInternalState(next);
    onStateChange?.(next);
  };

  const cycleNextState = () => {
    triggerSpringPop();
    if (!tapToCycle) return;
    const idx = MASCOT_STATES.indexOf(activeState);
    selectState(MASCOT_STATES[(idx + 1) % MASCOT_STATES.length]);
  };

  // State-specific bone choreography curves (5-point periodic loop 0 -> 0.25 -> 0.5 -> 0.75 -> 1)
  const t = [0, 0.25, 0.5, 0.75, 1];
  const scale = size / 360;
  const rigW = 300 * scale;
  const rigH = 360 * scale;

  const hipY = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'fly'
        ? [-26 * scale, -36 * scale, -26 * scale, -18 * scale, -26 * scale]
        : activeState === 'happy'
          ? [0, -24 * scale, 0, -24 * scale, 0]
          : activeState === 'run'
            ? [-4 * scale, -14 * scale, -4 * scale, -14 * scale, -4 * scale]
            : activeState === 'walk'
              ? [0, -6 * scale, 0, -6 * scale, 0]
              : [0, -3 * scale, 0, -3 * scale, 0],
  });

  const bodyRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'fly'
        ? ['16deg', '20deg', '16deg', '12deg', '16deg']
        : activeState === 'run'
          ? ['11deg', '14deg', '11deg', '14deg', '11deg']
          : activeState === 'walk'
            ? ['3deg', '5deg', '3deg', '5deg', '3deg']
            : activeState === 'happy'
              ? ['-4deg', '4deg', '-4deg', '4deg', '-4deg']
              : ['-2deg', '2deg', '-2deg', '2deg', '-2deg'],
  });

  const headRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'fly'
        ? ['-12deg', '-8deg', '-12deg', '-15deg', '-12deg']
        : activeState === 'run'
          ? ['-8deg', '-5deg', '-8deg', '-5deg', '-8deg']
          : activeState === 'happy'
            ? ['-6deg', '6deg', '-6deg', '6deg', '-6deg']
            : ['2deg', '6deg', '2deg', '-2deg', '2deg'],
  });

  const armFrontRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'walk'
        ? ['0deg', '-24deg', '0deg', '24deg', '0deg']
        : activeState === 'run'
          ? ['0deg', '-42deg', '0deg', '42deg', '0deg']
          : activeState === 'fly'
            ? ['52deg', '68deg', '52deg', '42deg', '52deg']
            : activeState === 'happy'
              ? ['128deg', '144deg', '128deg', '144deg', '128deg']
              : ['14deg', '20deg', '14deg', '10deg', '14deg'],
  });

  const armBackRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'walk'
        ? ['0deg', '24deg', '0deg', '-24deg', '0deg']
        : activeState === 'run'
          ? ['0deg', '42deg', '0deg', '-42deg', '0deg']
          : activeState === 'fly'
            ? ['-110deg', '-124deg', '-110deg', '-100deg', '-110deg']
            : activeState === 'happy'
              ? ['-128deg', '-144deg', '-128deg', '-144deg', '-128deg']
              : ['-124deg', '-152deg', '-124deg', '-152deg', '-124deg'], // Joyful wave beside face!
  });

  const legFrontRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'walk'
        ? ['0deg', '26deg', '0deg', '-26deg', '0deg']
        : activeState === 'run'
          ? ['0deg', '44deg', '0deg', '-44deg', '0deg']
          : activeState === 'fly'
            ? ['24deg', '34deg', '24deg', '18deg', '24deg']
            : activeState === 'happy'
              ? ['0deg', '14deg', '0deg', '-10deg', '0deg']
              : ['-2deg', '-2deg', '-2deg', '-2deg', '-2deg'],
  });

  const legBackRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'walk'
        ? ['0deg', '-26deg', '0deg', '26deg', '0deg']
        : activeState === 'run'
          ? ['0deg', '-44deg', '0deg', '44deg', '0deg']
          : activeState === 'fly'
            ? ['34deg', '26deg', '34deg', '42deg', '34deg']
            : activeState === 'happy'
              ? ['0deg', '-14deg', '0deg', '10deg', '0deg']
              : ['3deg', '3deg', '3deg', '3deg', '3deg'],
  });

  const tailRot = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'happy'
        ? ['-18deg', '22deg', '-18deg', '22deg', '-18deg']
        : ['-10deg', '12deg', '-10deg', '12deg', '-10deg'],
  });

  const backpackBounce = cycle.interpolate({
    inputRange: t,
    outputRange: [0, 3 * scale, 0, -2 * scale, 0],
  });

  const shadowScale = cycle.interpolate({
    inputRange: t,
    outputRange:
      activeState === 'fly'
        ? [0.64, 0.56, 0.64, 0.72, 0.64]
        : activeState === 'happy'
          ? [1, 0.74, 1, 0.74, 1]
          : [1, 0.9, 1, 0.9, 1],
  });

  // Fallback pose sprite for Leo companion
  const leoSource =
    activeState === 'run'
      ? LeoPoseAssets.run
      : activeState === 'fly'
        ? LeoPoseAssets.fly
        : activeState === 'happy'
          ? LeoPoseAssets.happy
          : activeState === 'wave'
            ? LeoPoseAssets.wave
            : LeoPoseAssets.idle;

  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={cycleNextState}
        accessibilityLabel={`Animated ${character} mascot (${activeState}). Tap to change pose.`}
        style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      >
        {/* Synced ground shadow */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 3,
            width: size * 0.52,
            height: size * 0.1,
            borderRadius: size,
            backgroundColor: 'rgba(15, 23, 42, 0.22)',
            transform: [{ scaleX: shadowScale }],
          }}
        />

        {character === 'molly' ? (
          <Animated.View
            style={{
              width: rigW,
              height: rigH,
              transform: [
                { translateX: ptrX },
                { translateY: Animated.add(hipY, ptrY) },
                { rotate: bodyRot },
                { scaleX: popScaleX },
                { scaleY: popScaleY },
              ],
            }}
          >
            {/* 1. Tail (z:1) */}
            <RigBone
              source={MollyRigAssets.tail}
              scale={scale}
              px={98}
              py={244}
              offsetX={-62}
              offsetY={-22}
              width={76}
              height={47}
              rotateDeg={tailRot}
            />
            {/* 2. Backpack with secondary bounce (z:1) */}
            <RigBone
              source={MollyRigAssets.backpack}
              scale={scale}
              px={106}
              py={170}
              offsetX={-70}
              offsetY={-44}
              width={118}
              height={122}
              rotateDeg="0deg"
              extraTranslateY={backpackBounce}
            />
            {/* 3. Back Arm — 78% depth-shaded, flipped for far shoulder (z:2) */}
            <RigBone
              source={MollyRigAssets.armBack}
              scale={scale}
              px={196}
              py={166}
              offsetX={-20}
              offsetY={-18}
              width={58}
              height={133}
              rotateDeg={armBackRot}
              flipX
            />
            {/* 4. Back Leg — 78% depth-shaded (z:2) */}
            <RigBone
              source={MollyRigAssets.legBack}
              scale={scale}
              px={172}
              py={252}
              offsetX={-38}
              offsetY={-18}
              width={74}
              height={131}
              rotateDeg={legBackRot}
            />
            {/* 5. Front Leg (z:3) */}
            <RigBone
              source={MollyRigAssets.leg}
              scale={scale}
              px={132}
              py={254}
              offsetX={-38}
              offsetY={-18}
              width={76}
              height={135}
              rotateDeg={legFrontRot}
            />
            {/* 6. Torso (z:4) */}
            <RigBone
              source={MollyRigAssets.torso}
              scale={scale}
              px={150}
              py={196}
              offsetX={-78}
              offsetY={-66}
              width={156}
              height={184}
              rotateDeg="0deg"
            />
            {/* 7. Head (z:5) */}
            <RigBone
              source={MollyRigAssets.head}
              scale={scale}
              px={150}
              py={134}
              offsetX={-108}
              offsetY={-142}
              width={212}
              height={188}
              rotateDeg={headRot}
            />
            {/* 8. Front Arm (z:6) */}
            <RigBone
              source={MollyRigAssets.arm}
              scale={scale}
              px={106}
              py={168}
              offsetX={-32}
              offsetY={-18}
              width={62}
              height={142}
              rotateDeg={armFrontRot}
            />
          </Animated.View>
        ) : (
          <Animated.View
            style={{
              width: size,
              height: size,
              transform: [
                { translateX: ptrX },
                { translateY: Animated.add(hipY, ptrY) },
                { rotate: bodyRot },
                { scaleX: popScaleX },
                { scaleY: popScaleY },
              ],
            }}
          >
            <Image source={leoSource} resizeMode="contain" style={{ width: size, height: size }} />
          </Animated.View>
        )}
      </Pressable>

      {showControls && (
        <View style={styles.controlsRow}>
          {MASCOT_STATES.map((st) => {
            const active = activeState === st;
            return (
              <Pressable
                key={st}
                onPress={() => selectState(st)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.mintDark : colors.surfaceMuted,
                    borderColor: active ? colors.brandGreen : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : colors.textSecondary,
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'capitalize',
                  }}
                >
                  {st}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
});
