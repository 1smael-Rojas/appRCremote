import React, { useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';

interface TouchButtonProps {
  label: string;
  onTouchChange: (isActive: boolean) => void;
  style?: StyleProp<ViewStyle>;
  activeStyle?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

export const TouchButton: React.FC<TouchButtonProps> = ({
  label,
  onTouchChange,
  style,
  activeStyle,
  labelStyle,
}) => {
  const [isPressed, setIsPressed] = useState<boolean>(false);

  const handleGrant = () => {
    setIsPressed(true);
    onTouchChange(true);
  };

  const handleRelease = () => {
    setIsPressed(false);
    onTouchChange(false);
  };

  return (
    <View
      style={[
        styles.button,
        style,
        isPressed && [styles.buttonActive, activeStyle],
      ]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={handleGrant}
      onResponderRelease={handleRelease}
      onResponderTerminate={handleRelease}
      pointerEvents="auto"
    >
      <Text style={[styles.label, labelStyle, isPressed && styles.labelActive]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    width: 100,
    height: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  buttonActive: {
    backgroundColor: '#00D2FF',
    borderColor: '#00D2FF',
    shadowColor: '#00D2FF',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
  label: {
    color: '#E0E0E0',
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  labelActive: {
    color: '#0F172A',
  },
});
