import { Provider } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { PermissionStatus } from '@capgo/capacitor-bluetooth-low-energy';
import { PLUGIN_BLUETOOTH, type PluginBluetooth } from '../services/bluetooth.service';

type Escucha = (evento: never) => void;

// Plugin simulado: cada prueba decide el estado del Bluetooth y qué llega por el aire
export class PluginBluetoothFalso implements PluginBluetooth {
  esNativo = true;
  encendido = true;
  permiso: PermissionStatus['bluetooth'] = 'granted';
  version: number | null = 37; // Android 17, como los emuladores
  ubicacionEncendida = true;
  errorAlAnunciar: Error | null = null;

  readonly llamadas: { metodo: string; opciones?: unknown }[] = [];
  private escuchas = new Map<string, Escucha[]>();
  private pausas = new Map<string, Promise<void>>();

  // La próxima llamada a ese método espera hasta que la prueba llame a la función devuelta
  pausarProxima(metodo: string): () => void {
    let seguir!: () => void;
    this.pausas.set(metodo, new Promise<void>((resolver) => (seguir = resolver)));
    return () => seguir();
  }

  emitir(evento: string, datos: unknown) {
    for (const escucha of this.escuchas.get(evento) ?? []) {
      escucha(datos as never);
    }
  }

  cantidadDeEscuchas(): number {
    return [...this.escuchas.values()].reduce((total, lista) => total + lista.length, 0);
  }

  llamo(metodo: string): boolean {
    return this.llamadas.some((l) => l.metodo === metodo);
  }

  private async anotar(metodo: string, opciones?: unknown) {
    this.llamadas.push({ metodo, opciones });
    const pausa = this.pausas.get(metodo);
    if (pausa) {
      this.pausas.delete(metodo);
      await pausa;
    }
  }

  initialize: PluginBluetooth['initialize'] = async (opciones) =>
    this.anotar('initialize', opciones);
  isEnabled: PluginBluetooth['isEnabled'] = async () => ({ enabled: this.encendido });
  requestPermissions: PluginBluetooth['requestPermissions'] = async () => ({
    bluetooth: this.permiso,
    location: 'prompt',
  });
  checkPermissions: PluginBluetooth['checkPermissions'] = async () => ({
    bluetooth: this.permiso,
    location: 'prompt',
  });
  startScan: PluginBluetooth['startScan'] = async (opciones) => this.anotar('startScan', opciones);
  stopScan: PluginBluetooth['stopScan'] = async () => this.anotar('stopScan');
  connect: PluginBluetooth['connect'] = async (opciones) => this.anotar('connect', opciones);
  discoverServices: PluginBluetooth['discoverServices'] = async (opciones) =>
    this.anotar('discoverServices', opciones);
  writeCharacteristic: PluginBluetooth['writeCharacteristic'] = async (opciones) =>
    this.anotar('writeCharacteristic', opciones);
  disconnect: PluginBluetooth['disconnect'] = async (opciones) =>
    this.anotar('disconnect', opciones);
  addGattService: PluginBluetooth['addGattService'] = async (opciones) =>
    this.anotar('addGattService', opciones);
  removeGattService: PluginBluetooth['removeGattService'] = async (opciones) =>
    this.anotar('removeGattService', opciones);
  startAdvertising: PluginBluetooth['startAdvertising'] = async (opciones) => {
    await this.anotar('startAdvertising', opciones);
    if (this.errorAlAnunciar) {
      throw this.errorAlAnunciar;
    }
  };
  stopAdvertising: PluginBluetooth['stopAdvertising'] = async () => this.anotar('stopAdvertising');
  openBluetoothSettings: PluginBluetooth['openBluetoothSettings'] = async () =>
    this.anotar('openBluetoothSettings');
  openAppSettings: PluginBluetooth['openAppSettings'] = async () => this.anotar('openAppSettings');
  isLocationEnabled: PluginBluetooth['isLocationEnabled'] = async () => ({
    enabled: this.ubicacionEncendida,
  });
  openLocationSettings: PluginBluetooth['openLocationSettings'] = async () =>
    this.anotar('openLocationSettings');
  versionAndroid: PluginBluetooth['versionAndroid'] = async () => this.version;

  addListener = (async (evento: string, escucha: Escucha): Promise<PluginListenerHandle> => {
    this.escuchas.set(evento, [...(this.escuchas.get(evento) ?? []), escucha]);
    return {
      remove: async () => {
        this.escuchas.set(
          evento,
          (this.escuchas.get(evento) ?? []).filter((e) => e !== escucha),
        );
      },
    };
  }) as PluginBluetooth['addListener'];
}

export function proveerBluetoothFalso(plugin = new PluginBluetoothFalso()): Provider {
  return { provide: PLUGIN_BLUETOOTH, useValue: plugin };
}
