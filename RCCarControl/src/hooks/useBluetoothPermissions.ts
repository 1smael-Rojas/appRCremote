import { useState, useCallback } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';

export const useBluetoothPermissions = () => {
  const [hasPermissions, setHasPermissions] = useState<boolean>(false);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      setHasPermissions(true);
      return true;
    }

    try {
      const apiLevel = parseInt(Platform.Version.toString(), 10);

      if (apiLevel >= 31) {
        // Android 12+ permissions
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ]);

        const scanGranted =
          granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED;
        const connectGranted =
          granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED;

        const allGranted = scanGranted && connectGranted;
        setHasPermissions(allGranted);
        return allGranted;
      } else {
        // Android 11 and below permissions
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Permiso de Ubicación requerido',
            message:
              'Se necesita permiso de ubicación para escanear y conectarse a dispositivos Bluetooth en versiones anteriores de Android.',
            buttonNeutral: 'Preguntar más tarde',
            buttonNegative: 'Cancelar',
            buttonPositive: 'OK',
          }
        );

        const locationGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
        setHasPermissions(locationGranted);
        return locationGranted;
      }
    } catch (err) {
      console.warn('Error al solicitar permisos de Bluetooth:', err);
      setHasPermissions(false);
      return false;
    }
  }, []);

  return {
    hasPermissions,
    requestPermissions,
  };
};
