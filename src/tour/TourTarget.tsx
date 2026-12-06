import React, { useEffect, useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { TourTargetId } from './tourConfig';
import { useProductTour } from './TourContext';

export function TourTarget({
  id,
  children,
  style,
}: {
  id: TourTargetId;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const ref = useRef<any>(null);
  const { registerTarget, unregisterTarget, remeasureActiveTarget, currentStep } = useProductTour();

  useEffect(() => {
    registerTarget(id, ref);
    return () => unregisterTarget(id);
  }, [id, registerTarget, unregisterTarget]);

  const handleLayout = () => {
    if (currentStep?.targetId === id) {
      remeasureActiveTarget();
    }
  };

  return (
    <View ref={ref} collapsable={false} onLayout={handleLayout} style={style}>
      {children}
    </View>
  );
}
