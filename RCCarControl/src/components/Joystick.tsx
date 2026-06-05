import React, { useRef } from 'react';
import { View, StyleSheet, PanResponder, Animated } from 'react-native';

interface JoystickProps {
  onMove: (x: number, y: number) => void;
  onRelease: () => void;
  axis?: 'both' | 'x' | 'y';
  size?: number;
  knobSize?: number;
}

export const Joystick: React.FC<JoystickProps> = ({
  onMove,
  onRelease,
  axis = 'both',
  size = 150,
  knobSize = 60,
}) => {
  // Animated value for tracking knob position
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const maxRadius = (size - knobSize) / 2;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
          x: 0,
          y: 0,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (evt, gestureState) => {
        let dx = gestureState.dx;
        let dy = gestureState.dy;

        // Constrain coordinates based on selected axis configuration
        if (axis === 'x') {
          dy = 0;
        } else if (axis === 'y') {
          dx = 0;
        }

        // Normalize output coordinate system from -1.0 to 1.0 based on raw drag distance,
        // allowing diagonal inputs to reach full range (1.0) on both axes independently.
        const normalizedX = Math.max(-1, Math.min(1, dx / maxRadius));
        const normalizedY = Math.max(-1, Math.min(1, -dy / maxRadius));

        // Limit visual knob position to outer circle boundaries
        const distance = Math.sqrt(dx * dx + dy * dy);
        let x = dx;
        let y = dy;

        if (distance > maxRadius) {
          x = (dx / distance) * maxRadius;
          y = (dy / distance) * maxRadius;
        }

        // Update animated position
        pan.setValue({ x, y });

        onMove(normalizedX, normalizedY);
      },
      onPanResponderRelease: () => {
        // Return joystick to center with a spring physics animation
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 5,
          tension: 40,
          useNativeDriver: true,
        }).start();

        onRelease();
      },
      onPanResponderTerminate: () => {
        // Handle gestures interrupted by system events (e.g. phone call dialogs)
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 5,
          tension: 40,
          useNativeDriver: true,
        }).start();

        onRelease();
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.knob,
          {
            width: knobSize,
            height: knobSize,
            borderRadius: knobSize / 2,
            transform: pan.getTranslateTransform(),
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(30, 41, 59, 0.4)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  knob: {
    backgroundColor: '#00D2FF',
    borderWidth: 2,
    borderColor: '#F8FAFC',
    shadowColor: '#00D2FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 6,
  },
});
export default Joystick;
