import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  useColorScheme,
  Alert,
} from 'react-native';
import { useBluetooth } from './src/hooks/useBluetooth';
import { useBluetoothPermissions } from './src/hooks/useBluetoothPermissions';
import { Joystick } from './src/components/Joystick';
import { DeviceModal } from './src/components/DeviceModal';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  
  // Custom hooks for Bluetooth connections
  const { hasPermissions, requestPermissions } = useBluetoothPermissions();
  const {
    devices,
    connectedDevice,
    isConnecting,
    isConnected,
    bluetoothEnabled,
    enableBluetooth,
    getPairedDevices,
    connectDevice,
    disconnectDevice,
    sendCommand,
  } = useBluetooth();

  // Control direction states (independent states)
  const [forward, setForward] = useState<boolean>(false);
  const [backward, setBackward] = useState<boolean>(false);
  const [left, setLeft] = useState<boolean>(false);
  const [right, setRight] = useState<boolean>(false);

  // Progressive analog values
  const [rawX, setRawX] = useState<number>(0);         // -1.0 to 1.0
  const [rawY, setRawY] = useState<number>(0);         // -1.0 to 1.0
  const [rawSpeed, setRawSpeed] = useState<number>(0); // 0 to 255 based on rawY
  const [angle, setAngle] = useState<number>(90);      // 62 to 118 (90 center)

  // Lights System State (Headlights and Taillights - Persistent)
  const [frontLights, setFrontLights] = useState<boolean>(false);
  const [rearLights, setRearLights] = useState<boolean>(false);

  // UI display states
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [lastSentCommand, setLastSentCommand] = useState<string>('C,0,90;');

  // Refs for tracking sending timestamps to prevent buffer overloads
  const lastCommandRef = useRef<string>('C,0,90;');
  const lastSendTimeRef = useRef<number>(0);
  const THROTTLE_MS = 60; // Max frequency: ~16 updates per second

  // Request permissions on startup
  useEffect(() => {
    requestPermissions();
  }, [requestPermissions]);

  // Handle single unified joystick movements (Eje Y = Throttle, Eje X = Steering)
  const handleJoystickMove = (x: number, y: number) => {
    setRawX(x);
    setRawY(y);

    // 1. Throttle Logic (Eje Y: range -1.0 to 1.0, inverted so dragging up is positive)
    if (y > 0.05) {
      setForward(true);
      setBackward(false);
      setRawSpeed(Math.round(y * 255));
    } else if (y < -0.05) {
      setForward(false);
      setBackward(true);
      setRawSpeed(Math.round(Math.abs(y) * 255));
    } else {
      setForward(false);
      setBackward(false);
      setRawSpeed(0);
    }

    // 2. Steering Logic (Eje X: range -1.0 to 1.0)
    if (x > 0.05) {
      setRight(true);
      setLeft(false);
    } else if (x < -0.05) {
      setRight(false);
      setLeft(true);
    } else {
      setRight(false);
      setLeft(false);
    }

    // Map x [-1.0, 1.0] to progressive servo angle range [62, 118] (Center 90, offset 28)
    const calculatedAngle = Math.round(90 + x * 28);
    setAngle(calculatedAngle);
  };

  const handleJoystickRelease = () => {
    // Reset all states when joystick snaps back to center
    setRawX(0);
    setRawY(0);
    setForward(false);
    setBackward(false);
    setLeft(false);
    setRight(false);
    setRawSpeed(0);
    setAngle(90);
  };

  // Combine joystick telemetry and send serial commands
  useEffect(() => {
    if (!isConnected) return;

    // Reducción automática de velocidad al girar:
    // Sin giro (rawX = 0) -> 100% de la velocidad
    // Giro máximo (abs(rawX) = 1.0) -> reducida al 90% (factor 0.9)
    // Reducción progresiva lineal según la intensidad del giro.
    const steeringFactor = 1.0 - (Math.abs(rawX) * 0.10);
    const scaledSpeed = Math.round(rawSpeed * steeringFactor);

    // Calculate final signed speed value
    let finalSpeed = 0;
    if (forward) {
      finalSpeed = scaledSpeed;
    } else if (backward) {
      finalSpeed = -scaledSpeed;
    }

    // Build the progressive command string: C,speed,angle;
    const cmd = `C,${finalSpeed},${angle};`;

    // Safety checks
    const isSafetyStop = finalSpeed === 0 && angle === 90;
    const isDifferent = cmd !== lastCommandRef.current;

    if (isDifferent) {
      const now = Date.now();
      
      // Safety stop is sent instantly (without throttling) to prevent collisions
      if (isSafetyStop) {
        lastCommandRef.current = cmd;
        setLastSentCommand(cmd);
        sendCommand(cmd);
      }
      // Progressive telemetry updates are throttled to maintain serial channel stability
      else if (now - lastSendTimeRef.current >= THROTTLE_MS) {
        lastSendTimeRef.current = now;
        lastCommandRef.current = cmd;
        setLastSentCommand(cmd);
        sendCommand(cmd);
      }
    }
  }, [forward, backward, left, right, rawSpeed, angle, rawX, isConnected, sendCommand]);

  // Toggle front headlights
  const toggleFrontLights = () => {
    const nextState = !frontLights;
    setFrontLights(nextState);
    if (isConnected) {
      sendCommand(nextState ? 'LF_ON;' : 'LF_OFF;');
    }
  };

  // Toggle rear taillights
  const toggleRearLights = () => {
    const nextState = !rearLights;
    setRearLights(nextState);
    if (isConnected) {
      sendCommand(nextState ? 'LR_ON;' : 'LR_OFF;');
    }
  };

  // Open bluetooth connection dialog
  const handleOpenConnectModal = async () => {
    if (!hasPermissions) {
      const ok = await requestPermissions();
      if (!ok) {
        Alert.alert(
          'Permisos necesarios',
          'Concede los permisos de Bluetooth para poder buscar el auto RC.'
        );
        return;
      }
    }

    if (!bluetoothEnabled) {
      const ok = await enableBluetooth();
      if (!ok) return;
    }

    await getPairedDevices();
    setModalVisible(true);
  };

  const handleConnectDevice = async (address: string) => {
    const success = await connectDevice(address);
    if (success) {
      setModalVisible(false);
      // Synchronize states
      setTimeout(() => {
        sendCommand('C,0,90;');
        // Synchronize lights state upon connection
        sendCommand(frontLights ? 'LF_ON;' : 'LF_OFF;');
        sendCommand(rearLights ? 'LR_ON;' : 'LR_OFF;');
      }, 500);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      
      {/* Main Console View (Centered layout) */}
      <View style={styles.dashboardContainer} pointerEvents="box-none">
        
        {/* Left Space (Keeps the centered console mathematically balanced) */}
        <View style={styles.sidePanelLeft} />

        {/* Center Panel (Joystick + Telemetry Stacked Vertically) */}
        <View style={styles.centerConsole} pointerEvents="box-none">
          
          {/* Top Row: Telemetry (Serial + BT Status) */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryHeader}>
              <Text style={styles.headerTitle}>RC Bluetooth Pro v1.7.0</Text>
              <Text
                style={[
                  styles.connectionBadge,
                  isConnected ? styles.badgeConnected : styles.badgeDisconnected,
                ]}
              >
                {isConnected ? 'CONECTADO' : 'DESCONECTADO'}
              </Text>
            </View>

            <View style={styles.telemetryGrid}>
              <View style={styles.telemetryItem}>
                <Text style={styles.telemetryLabel}>COMANDO</Text>
                <Text style={styles.telemetryValue}>{lastSentCommand}</Text>
              </View>
              <View style={styles.telemetryItem}>
                <Text style={styles.telemetryLabel}>GIRO SERVO</Text>
                <Text style={styles.telemetryValue}>{angle}°</Text>
              </View>
              <View style={styles.telemetryItem}>
                <Text style={styles.telemetryLabel}>PWM REAL</Text>
                <Text style={styles.telemetryValue}>
                  {Math.round(
                    rawSpeed * (1.0 - (Math.abs(rawX) * 0.10))
                  )}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom Row: Centered Joystick */}
          <View style={styles.joystickContainer} pointerEvents="box-none">
            <Joystick
              axis="both"
              onMove={handleJoystickMove}
              onRelease={handleJoystickRelease}
              size={180}
              knobSize={70}
            />
          </View>

        </View>

        {/* Right Panel (Connect Button + Light Toggles) */}
        <View style={styles.sidePanelRight}>
          
          {/* Bluetooth Connection Button */}
          <TouchableOpacity
            style={[styles.connectButton, isConnected && styles.disconnectButton]}
            onPress={isConnected ? disconnectDevice : handleOpenConnectModal}
            disabled={isConnecting}
          >
            <Text style={styles.connectButtonText}>
              {isConnected ? 'Desconectar' : 'Conectar Auto'}
            </Text>
          </TouchableOpacity>

          {/* Lights Control Console */}
          <View style={styles.lightsCard}>
            <Text style={styles.lightsTitle}>LUCES RC</Text>

            <TouchableOpacity
              style={[styles.lightToggleBtn, frontLights && styles.lightToggleBtnActive]}
              onPress={toggleFrontLights}
              activeOpacity={0.8}
            >
              <Text style={styles.lightBtnIcon}>🔆</Text>
              <View style={styles.lightBtnInfo}>
                <Text style={styles.lightBtnLabel}>DELANTERAS</Text>
                <Text style={[styles.lightBtnState, frontLights && styles.lightBtnStateActive]}>
                  {frontLights ? 'ON' : 'OFF'}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.lightToggleBtn, rearLights && styles.lightToggleBtnActive]}
              onPress={toggleRearLights}
              activeOpacity={0.8}
            >
              <Text style={styles.lightBtnIcon}>🔴</Text>
              <View style={styles.lightBtnInfo}>
                <Text style={styles.lightBtnLabel}>TRASERAS</Text>
                <Text style={[styles.lightBtnState, rearLights && styles.lightBtnStateActive]}>
                  {rearLights ? 'ON' : 'OFF'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

        </View>

      </View>

      {/* Version Overlay (Bottom-Left) */}
      <View style={styles.versionContainer}>
        <Text style={styles.versionText}>v1.7.0</Text>
      </View>

      {/* Bluetooth Connection Modal */}
      <DeviceModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        devices={devices}
        onConnect={handleConnectDevice}
        isConnecting={isConnecting}
        onRefresh={getPairedDevices}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  dashboardContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 25,
    paddingVertical: 15,
  },
  sidePanelLeft: {
    width: 140, // Keeps the centered console mathematically balanced
  },
  sidePanelRight: {
    width: 160,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  centerConsole: {
    flex: 1,
    maxWidth: 400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  telemetryCard: {
    width: '100%',
    backgroundColor: '#1E293B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginBottom: 10,
  },
  telemetryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 8,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#00D2FF',
  },
  connectionBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  badgeConnected: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    color: '#10B981',
  },
  badgeDisconnected: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    color: '#EF4444',
  },
  telemetryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  telemetryItem: {
    alignItems: 'center',
    flex: 1,
  },
  telemetryLabel: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: 'bold',
    letterSpacing: 1,
    marginBottom: 2,
  },
  telemetryValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#F1F5F9',
    fontFamily: 'monospace',
  },
  joystickContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  connectButton: {
    width: '100%',
    backgroundColor: '#00D2FF',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#00D2FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 12,
  },
  disconnectButton: {
    backgroundColor: '#EF4444',
    shadowColor: '#EF4444',
  },
  connectButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  lightsCard: {
    width: '100%',
    backgroundColor: '#1E293B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  lightsTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#94A3B8',
    letterSpacing: 2,
    marginBottom: 10,
  },
  lightToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginVertical: 5,
  },
  lightToggleBtnActive: {
    backgroundColor: 'rgba(0, 210, 255, 0.08)',
    borderColor: '#00D2FF',
  },
  lightBtnIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  lightBtnInfo: {
    flex: 1,
  },
  lightBtnLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#64748B',
  },
  lightBtnState: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
  },
  lightBtnStateActive: {
    color: '#00D2FF',
  },
  versionContainer: {
    position: 'absolute',
    bottom: 12,
    left: 15,
  },
  versionText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
});

export default App;
