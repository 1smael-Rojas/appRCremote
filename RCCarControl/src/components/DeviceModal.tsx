import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { BluetoothDevice } from 'react-native-bluetooth-classic';

interface DeviceModalProps {
  visible: boolean;
  onClose: () => void;
  devices: BluetoothDevice[];
  onConnect: (address: string) => void;
  isConnecting: boolean;
  onRefresh: () => void;
}

export const DeviceModal: React.FC<DeviceModalProps> = ({
  visible,
  onClose,
  devices,
  onConnect,
  isConnecting,
  onRefresh,
}) => {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalBackground}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Seleccionar Dispositivo Bluetooth</Text>
          <Text style={styles.modalSubtitle}>
            Asegúrate de haber emparejado previamente el módulo HC-05 desde los ajustes de Android.
          </Text>

          {isConnecting ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color="#00D2FF" />
              <Text style={styles.loaderText}>Conectando con el auto RC...</Text>
            </View>
          ) : (
            <FlatList
              data={devices}
              keyExtractor={(item) => item.address}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No se encontraron dispositivos vinculados.</Text>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.deviceItem}
                  onPress={() => onConnect(item.address)}
                  activeOpacity={0.7}
                >
                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceName}>{item.name || 'Dispositivo sin nombre'}</Text>
                    <Text style={styles.deviceAddress}>{item.address}</Text>
                  </View>
                  <Text style={styles.connectLabel}>Conectar</Text>
                </TouchableOpacity>
              )}
              style={styles.list}
            />
          )}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.modalButton, styles.refreshButton]}
              onPress={onRefresh}
              disabled={isConnecting}
            >
              <Text style={styles.buttonText}>Actualizar Lista</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.closeButton]}
              onPress={onClose}
              disabled={isConnecting}
            >
              <Text style={styles.buttonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: '#1E293B',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#00D2FF',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  loaderContainer: {
    padding: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 16,
    color: '#E2E8F0',
    fontSize: 16,
    fontWeight: '600',
  },
  list: {
    maxHeight: 250,
    marginBottom: 20,
  },
  deviceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  deviceInfo: {
    flex: 1,
    paddingRight: 10,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  deviceAddress: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  connectLabel: {
    color: '#00D2FF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748B',
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  refreshButton: {
    backgroundColor: '#00D2FF',
  },
  closeButton: {
    backgroundColor: '#475569',
  },
  buttonText: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
