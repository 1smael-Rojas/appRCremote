import { useState, useEffect, useCallback, useRef } from 'react';
import RNBluetoothClassic, { BluetoothDevice } from 'react-native-bluetooth-classic';
import { Alert } from 'react-native';

export const useBluetooth = () => {
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<BluetoothDevice | null>(null);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [bluetoothEnabled, setBluetoothEnabled] = useState<boolean>(false);
  
  // Track device connection via ref to prevent stale closures in callbacks
  const deviceRef = useRef<BluetoothDevice | null>(null);

  // Check if Bluetooth is enabled
  const checkBluetoothEnabled = useCallback(async (): Promise<boolean> => {
    try {
      const enabled = await RNBluetoothClassic.isBluetoothEnabled();
      setBluetoothEnabled(enabled);
      return enabled;
    } catch (err) {
      console.warn('Error checking Bluetooth enabled:', err);
      return false;
    }
  }, []);

  // Request to enable Bluetooth
  const enableBluetooth = useCallback(async (): Promise<boolean> => {
    try {
      const enabled = await RNBluetoothClassic.requestBluetoothEnabled();
      setBluetoothEnabled(enabled);
      return enabled;
    } catch (err) {
      console.warn('Error enabling Bluetooth:', err);
      Alert.alert('Error', 'No se pudo encender el Bluetooth.');
      return false;
    }
  }, []);

  // Fetch all paired (bonded) devices
  const getPairedDevices = useCallback(async () => {
    try {
      const enabled = await checkBluetoothEnabled();
      if (!enabled) return [];
      
      const bonded = await RNBluetoothClassic.getBondedDevices();
      setDevices(bonded);
      return bonded;
    } catch (err) {
      console.warn('Error getting bonded devices:', err);
      return [];
    }
  }, [checkBluetoothEnabled]);

  // Connect to a device
  const connectDevice = useCallback(async (address: string): Promise<boolean> => {
    setIsConnecting(true);
    try {
      console.log(`Intentando conectar a: ${address}`);
      const device = await RNBluetoothClassic.connectToDevice(address);
      setConnectedDevice(device);
      deviceRef.current = device;
      setIsConnected(true);
      console.log(`Conexión exitosa a: ${device.name}`);
      return true;
    } catch (err) {
      console.warn('Error connecting to device:', err);
      Alert.alert('Error de Conexión', 'No se pudo establecer conexión con el dispositivo Bluetooth.');
      setConnectedDevice(null);
      deviceRef.current = null;
      setIsConnected(false);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Disconnect from the current device
  const disconnectDevice = useCallback(async (): Promise<boolean> => {
    if (!deviceRef.current) return true;
    try {
      await deviceRef.current.disconnect();
      console.log('Desconectado exitosamente');
      setConnectedDevice(null);
      deviceRef.current = null;
      setIsConnected(false);
      return true;
    } catch (err) {
      console.warn('Error disconnecting device:', err);
      return false;
    }
  }, []);

  // Send a serial command
  const sendCommand = useCallback(async (cmd: string): Promise<boolean> => {
    const activeDevice = deviceRef.current;
    if (!activeDevice || !isConnected) {
      console.log('No hay dispositivo conectado para enviar el comando:', cmd);
      return false;
    }

    try {
      // Append semicolon delimiter for Arduino parser
      const formattedCmd = cmd.endsWith(';') ? cmd : cmd + ';';
      await activeDevice.write(formattedCmd);
      console.log(`[HC-05 Serial Send] Comando transmitido: "${formattedCmd}"`);
      return true;
    } catch (err) {
      console.warn(`Error al enviar comando (${cmd}):`, err);
      // If write fails, check if connection is broken
      const stillConnected = await activeDevice.isConnected();
      if (!stillConnected) {
        setConnectedDevice(null);
        deviceRef.current = null;
        setIsConnected(false);
        Alert.alert('Conexión perdida', 'Se perdió la conexión con el módulo Bluetooth.');
      }
      return false;
    }
  }, [isConnected]);

  // Setup connection state listener
  useEffect(() => {
    // Periodically verify if the device is still connected
    const interval = setInterval(async () => {
      const activeDevice = deviceRef.current;
      if (activeDevice && isConnected) {
        try {
          const connected = await activeDevice.isConnected();
          if (!connected) {
            setConnectedDevice(null);
            deviceRef.current = null;
            setIsConnected(false);
            Alert.alert('Conexión perdida', 'Se perdió la conexión con el módulo Bluetooth.');
          }
        } catch (err) {
          console.warn('Error verifying connection:', err);
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isConnected]);

  // Check Bluetooth state on mount
  useEffect(() => {
    checkBluetoothEnabled();
  }, [checkBluetoothEnabled]);

  return {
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
  };
};
