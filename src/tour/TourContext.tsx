import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { PRODUCT_TOUR_STEPS, TourStepDefinition, TourTargetId } from './tourConfig';

const TOUR_STORAGE_KEY = '@learnymol_tour_state_v1';

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TourPersistedState {
  started: boolean;
  completedSteps: string[];
  skipped: boolean;
  completed: boolean;
  currentStepIndex: number;
}

type TourPhase = 'idle' | 'intro' | 'active' | 'complete';

interface TourContextValue {
  phase: TourPhase;
  stepIndex: number;
  totalSteps: number;
  currentStep: TourStepDefinition | null;
  targetRect: TourRect | null;
  persisted: TourPersistedState;
  registerTarget: (id: TourTargetId, ref: React.RefObject<any>) => void;
  unregisterTarget: (id: TourTargetId) => void;
  remeasureActiveTarget: () => void;
  promptTourIfEligible: () => void;
  beginTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  closeTour: () => void;
  finishTour: () => void;
  replayTour: () => void;
  notifyTargetInteraction: (id: TourTargetId) => void;
}

const DEFAULT_PERSISTED: TourPersistedState = {
  started: false,
  completedSteps: [],
  skipped: false,
  completed: false,
  currentStepIndex: 0,
};

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [phase, setPhase] = useState<TourPhase>('idle');
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TourRect | null>(null);
  const [persisted, setPersisted] = useState<TourPersistedState>(DEFAULT_PERSISTED);
  const targetsRef = useRef<Map<TourTargetId, React.RefObject<any>>>(new Map());

  useEffect(() => {
    AsyncStorage.getItem(TOUR_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<TourPersistedState>;
        setPersisted({
          started: Boolean(parsed.started),
          completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps : [],
          skipped: Boolean(parsed.skipped),
          completed: Boolean(parsed.completed),
          currentStepIndex: typeof parsed.currentStepIndex === 'number' ? parsed.currentStepIndex : 0,
        });
      })
      .catch(() => {});
  }, []);

  const savePersisted = useCallback((next: TourPersistedState) => {
    setPersisted(next);
    AsyncStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const currentStep = phase === 'active' ? PRODUCT_TOUR_STEPS[stepIndex] ?? null : null;

  const measureTarget = useCallback((targetId: TourTargetId | undefined) => {
    if (!targetId) {
      setTargetRect(null);
      return;
    }
    const ref = targetsRef.current.get(targetId);
    const node = ref?.current;
    if (!node || typeof node.measureInWindow !== 'function') {
      setTargetRect(null);
      return;
    }
    try {
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        const win = Dimensions.get('window');
        if (width > 4 && height > 4 && y >= -40 && y < win.height) {
          setTargetRect({ x, y, width, height });
        } else {
          setTargetRect(null);
        }
      });
    } catch {
      setTargetRect(null);
    }
  }, []);

  const remeasureActiveTarget = useCallback(() => {
    if (phase !== 'active' || !currentStep) return;
    measureTarget(currentStep.targetId);
  }, [phase, currentStep, measureTarget]);

  // Navigate to the step's target screen & measure target with safe retries
  useEffect(() => {
    if (phase !== 'active' || !currentStep) {
      setTargetRect(null);
      return;
    }
    try {
      router.navigate(currentStep.targetScreen as never);
    } catch {
      // Non-fatal fallback
    }

    setTargetRect(null);
    const t1 = setTimeout(() => measureTarget(currentStep.targetId), 180);
    const t2 = setTimeout(() => measureTarget(currentStep.targetId), 460);
    const t3 = setTimeout(() => measureTarget(currentStep.targetId), 850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase, stepIndex, currentStep, router, measureTarget]);

  const registerTarget = useCallback(
    (id: TourTargetId, ref: React.RefObject<any>) => {
      targetsRef.current.set(id, ref);
      if (phase === 'active' && currentStep?.targetId === id) {
        setTimeout(() => measureTarget(id), 80);
      }
    },
    [phase, currentStep, measureTarget]
  );

  const unregisterTarget = useCallback((id: TourTargetId) => {
    targetsRef.current.delete(id);
  }, []);

  const promptTourIfEligible = useCallback(() => {
    if (persisted.completed || persisted.skipped) return;
    setPhase('intro');
  }, [persisted.completed, persisted.skipped]);

  const beginTour = useCallback(() => {
    setStepIndex(0);
    setPhase('active');
    savePersisted({
      ...persisted,
      started: true,
      skipped: false,
      currentStepIndex: 0,
    });
  }, [persisted, savePersisted]);

  const nextStep = useCallback(() => {
    if (phase !== 'active') return;
    const step = PRODUCT_TOUR_STEPS[stepIndex];
    const completedSet = new Set(persisted.completedSteps);
    if (step) completedSet.add(step.id);

    if (stepIndex + 1 >= PRODUCT_TOUR_STEPS.length) {
      setPhase('complete');
      savePersisted({
        started: true,
        completedSteps: Array.from(completedSet),
        skipped: false,
        completed: true,
        currentStepIndex: PRODUCT_TOUR_STEPS.length - 1,
      });
      return;
    }

    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    savePersisted({
      ...persisted,
      started: true,
      completedSteps: Array.from(completedSet),
      currentStepIndex: nextIdx,
    });
  }, [phase, stepIndex, persisted, savePersisted]);

  const prevStep = useCallback(() => {
    if (phase !== 'active' || stepIndex <= 0) return;
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    savePersisted({
      ...persisted,
      currentStepIndex: prevIdx,
    });
  }, [phase, stepIndex, persisted, savePersisted]);

  const skipTour = useCallback(() => {
    setPhase('idle');
    savePersisted({
      ...persisted,
      skipped: true,
    });
  }, [persisted, savePersisted]);

  const closeTour = useCallback(() => {
    setPhase('idle');
    savePersisted({
      ...persisted,
      skipped: true,
    });
  }, [persisted, savePersisted]);

  const finishTour = useCallback(() => {
    setPhase('idle');
    try {
      router.navigate('/(tabs)' as never);
    } catch {}
  }, [router]);

  const replayTour = useCallback(() => {
    setStepIndex(0);
    setPhase('intro');
    try {
      router.navigate('/(tabs)' as never);
    } catch {}
  }, [router]);

  const notifyTargetInteraction = useCallback(
    (id: TourTargetId) => {
      if (phase === 'active' && currentStep?.targetId === id) {
        setTimeout(() => nextStep(), 250);
      }
    },
    [phase, currentStep, nextStep]
  );

  const value = useMemo<TourContextValue>(
    () => ({
      phase,
      stepIndex,
      totalSteps: PRODUCT_TOUR_STEPS.length,
      currentStep,
      targetRect,
      persisted,
      registerTarget,
      unregisterTarget,
      remeasureActiveTarget,
      promptTourIfEligible,
      beginTour,
      nextStep,
      prevStep,
      skipTour,
      closeTour,
      finishTour,
      replayTour,
      notifyTargetInteraction,
    }),
    [
      phase,
      stepIndex,
      currentStep,
      targetRect,
      persisted,
      registerTarget,
      unregisterTarget,
      remeasureActiveTarget,
      promptTourIfEligible,
      beginTour,
      nextStep,
      prevStep,
      skipTour,
      closeTour,
      finishTour,
      replayTour,
      notifyTargetInteraction,
    ]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useProductTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error('useProductTour must be used inside TourProvider');
  }
  return ctx;
}
