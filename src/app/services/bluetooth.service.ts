import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Device } from '@capacitor/device';
import {
  BluetoothLowEnergy,
  type BleDevice,
  type BluetoothLowEnergyPlugin,
} from '@capgo/capacitor-bluetooth-low-energy';
import { PARQUEOS, type Parqueo } from '../data/parqueos';
import { PreferenciasPermisosService } from './preferencias-permisos.service';

// Se usa este plugin y no @capacitor-community/bluetooth-le (el de la guía) porque ese no
// puede anunciarse, y para recibir el teléfono tiene que anunciarse como periférico.

// UUIDs propios. Los cortos del Bluetooth SIG ya tienen dueño: el 180D de la guía es de ritmo cardíaco
export const SERVICIO_MOVIRD = 'd5c1e636-5f37-43cc-b55e-0f55c6f70274';
export const CARACTERISTICA_PARQUEO = '7a86ace5-494f-438a-83a2-4d981a384013';

export const TIEMPO_BUSQUEDA_MS = 10_000;
// El plugin no avisa si una conexión se cae antes de completarse, así que cada paso tiene un límite
export const TIEMPO_PASO_MS = 10_000;
// Pasado este tiempo, Recibir deja de anunciarse para ahorrar batería
export const TIEMPO_RECIBIR_MS = 2 * 60_000;

export type EstadoBluetooth =
  | 'inactivo'
  | 'preparando'
  | 'buscando'
  | 'busqueda-terminada'
  | 'enviando'
  | 'enviado'
  | 'esperando'
  | 'recibido'
  | 'tiempo-agotado'
  | 'apagado'
  | 'sin-permiso'
  | 'desactivado'
  | 'ubicacion-apagada'
  | 'no-compatible'
  | 'error';

const ESTADOS_EN_CURSO: readonly EstadoBluetooth[] = [
  'preparando',
  'buscando',
  'busqueda-terminada',
  'enviando',
  'esperando',
];

export interface TelefonoCercano {
  id: string;
  nombre: string | null;
  senal: number; // RSSI en dBm
}

type MetodosUsados =
  | 'initialize'
  | 'isEnabled'
  | 'checkPermissions'
  | 'requestPermissions'
  | 'startScan'
  | 'stopScan'
  | 'connect'
  | 'discoverServices'
  | 'writeCharacteristic'
  | 'disconnect'
  | 'addGattService'
  | 'removeGattService'
  | 'startAdvertising'
  | 'stopAdvertising'
  | 'isLocationEnabled'
  | 'openBluetoothSettings'
  | 'openAppSettings'
  | 'openLocationSettings'
  | 'addListener';

type PermisoBluetooth = Awaited<ReturnType<PluginBluetooth['requestPermissions']>>['bluetooth'];

export type PluginBluetooth = Pick<BluetoothLowEnergyPlugin, MetodosUsados> & {
  esNativo: boolean;
  versionAndroid(): Promise<number | null>; // null fuera de Android
};

// Igual que en NetworkService: un objeto simple que las pruebas reemplazan por uno simulado
export const PLUGIN_BLUETOOTH = new InjectionToken<PluginBluetooth>('PLUGIN_BLUETOOTH', {
  providedIn: 'root',
  factory: (): PluginBluetooth => {
    const ble = BluetoothLowEnergy;
    return {
      // Android e iOS. En el navegador no, porque la Web Bluetooth API no puede anunciarse
      esNativo: Capacitor.isNativePlatform(),
      initialize: (opciones) => ble.initialize(opciones),
      isEnabled: () => ble.isEnabled(),
      checkPermissions: () => ble.checkPermissions(),
      requestPermissions: () => ble.requestPermissions(),
      startScan: (opciones) => ble.startScan(opciones),
      stopScan: () => ble.stopScan(),
      connect: (opciones) => ble.connect(opciones),
      discoverServices: (opciones) => ble.discoverServices(opciones),
      writeCharacteristic: (opciones) => ble.writeCharacteristic(opciones),
      disconnect: (opciones) => ble.disconnect(opciones),
      addGattService: (opciones) => ble.addGattService(opciones),
      removeGattService: (opciones) => ble.removeGattService(opciones),
      startAdvertising: (opciones) => ble.startAdvertising(opciones),
      stopAdvertising: () => ble.stopAdvertising(),
      isLocationEnabled: () => ble.isLocationEnabled(),
      openBluetoothSettings: () => ble.openBluetoothSettings(),
      openAppSettings: () => ble.openAppSettings(),
      openLocationSettings: () => ble.openLocationSettings(),
      addListener: ble.addListener.bind(ble),
      versionAndroid: async () => (await Device.getInfo()).androidSDKVersion ?? null,
    };
  },
});

// Solo viaja el id del parqueo, como texto
export function parqueoABytes(parqueo: Parqueo): number[] {
  return Array.from(new TextEncoder().encode(String(parqueo.id)));
}

// Lo que llega viene de otro teléfono: si no es un parqueo que existe, se ignora
export function bytesAParqueo(bytes: readonly number[]): Parqueo | null {
  const texto = new TextDecoder().decode(new Uint8Array(bytes));
  if (!/^\d{1,4}$/.test(texto)) {
    return null;
  }
  return PARQUEOS.find((p) => p.id === Number(texto)) ?? null;
}

function mismoUuid(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function anunciaMoviRD(device: BleDevice): boolean {
  return device.serviceUuids?.some((uuid) => mismoUuid(uuid, SERVICIO_MOVIRD)) ?? false;
}

function conLimite<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new Error('Tiempo agotado')), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

const ignorar = () => undefined;

@Injectable({
  providedIn: 'root',
})
export class BluetoothService {
  private plugin = inject(PLUGIN_BLUETOOTH);
  private preferencias = inject(PreferenciasPermisosService);

  readonly disponible = this.plugin.esNativo;
  // Sin preguntar todavía se puede empezar a compartir: el permiso se pide en ese momento
  readonly permitido = computed(() => this.preferencias.bluetooth() !== false);
  readonly activado = computed(() => this.preferencias.bluetooth() === true);

  private _estado = signal<EstadoBluetooth>(this.permitido() ? 'inactivo' : 'desactivado');
  private _cercanos = signal<readonly TelefonoCercano[]>([]);
  private _recibido = signal<Parqueo | null>(null);

  readonly estado = this._estado.asReadonly();
  readonly cercanos = this._cercanos.asReadonly();
  readonly recibido = this._recibido.asReadonly();

  // Cada búsqueda, envío o recepción es una operación nueva; los avisos que lleguen tarde de
  // una anterior se descartan. Preparar y limpiar van en fila para que no se crucen en el plugin.
  private operacion = 0;
  private cola: Promise<void> = Promise.resolve();
  private escuchas: PluginListenerHandle[] = [];
  private temporizador?: ReturnType<typeof setTimeout>;
  private conectadoA: string | null = null;
  private servidorMontado = false;
  private adaptadorInicializado = false;

  async cambiarPermiso(permitido: boolean): Promise<void> {
    this.preferencias.cambiar('bluetooth', permitido);
    if (!permitido) {
      const necesitaLimpiar = this._estado() !== 'inactivo' && this._estado() !== 'desactivado';
      this.operacion++;
      this._estado.set('desactivado');
      this._cercanos.set([]);
      this._recibido.set(null);
      if (necesitaLimpiar) await this.liberar();
      return;
    }
    if (!this.disponible) {
      this._estado.set('inactivo');
      return;
    }
    const op = this.nuevaOperacion();
    await this.enCola(op, async () => {
      await this.plugin.initialize({ mode: 'central', showPowerAlert: false });
      this.adaptadorInicializado = true;
      if (!this.vigente(op)) return;
      const permiso = await this.autorizar(op);
      if (!this.vigente(op)) return;
      if (permiso === 'granted') {
        const { enabled } = await this.plugin.isEnabled();
        if (this.vigente(op)) this._estado.set(enabled ? 'inactivo' : 'apagado');
      } else {
        this.preferencias.cambiar('bluetooth', false);
        this._estado.set(permiso === 'denied' ? 'sin-permiso' : 'desactivado');
      }
    });
  }

  async revisarPermiso(): Promise<void> {
    if (!this.disponible || (!this.permitido() && this.estado() !== 'sin-permiso')) return;
    const op = this.operacion;
    try {
      const permiso = await this.plugin.checkPermissions();
      if (op !== this.operacion) return;
      if (permiso.bluetooth === 'denied') {
        if (this.permitido()) {
          const limpieza = this.cambiarPermiso(false);
          this._estado.set('sin-permiso');
          await limpieza;
        }
        return;
      }
      if (permiso.bluetooth !== 'granted') {
        // El sistema puede retirar el permiso y volver a preguntar la próxima vez
        if (this.activado()) this.preferencias.olvidarBluetooth();
        return;
      }
      if (!this.permitido()) {
        this._estado.set('desactivado');
        return;
      }
      // Solo se actualiza el adaptador cuando está libre. No se interrumpe una
      // transferencia ni se inicializa CoreBluetooth sin autorización previa.
      if (this.estado() !== 'inactivo' && this.estado() !== 'apagado') return;
      if (!this.adaptadorInicializado) {
        await this.plugin.initialize({ mode: 'central', showPowerAlert: false });
        this.adaptadorInicializado = true;
        if (!this.vigente(op)) return;
      }
      const { enabled } = await this.plugin.isEnabled();
      if (this.vigente(op)) this._estado.set(enabled ? 'inactivo' : 'apagado');
    } catch (error) {
      console.warn('Bluetooth: no se pudo revisar la autorización', error);
    }
  }

  buscarCercanos(): Promise<void> {
    if (!this.permitido()) {
      this._estado.set('desactivado');
      return Promise.resolve();
    }
    const op = this.nuevaOperacion();
    return this.enCola(op, async () => {
      if (!(await this.preparar(op, 'central'))) {
        return;
      }
      this.escuchas.push(
        await this.plugin.addListener('deviceScanned', ({ device }) => {
          if (this.vigente(op) && anunciaMoviRD(device)) {
            this.agregarCercano(device);
          }
        }),
      );
      // Sin filtro: el del plugin lo hace el chip Bluetooth, y en algunos (como el del emulador)
      // falla sin avisar y la búsqueda no arranca. Por eso se filtra en anunciaMoviRD()
      await this.plugin.startScan();
      if (this.vigente(op)) {
        this._estado.set('buscando');
        this.temporizador = setTimeout(() => void this.terminarBusqueda(op), TIEMPO_BUSQUEDA_MS);
      }
    });
  }

  // Solo se envía a un teléfono de la búsqueda en curso: así un doble toque no repite el envío
  async enviarParqueo(telefono: TelefonoCercano, parqueo: Parqueo): Promise<void> {
    if (!this.permitido()) return;
    const estado = this._estado();
    if (estado !== 'buscando' && estado !== 'busqueda-terminada') {
      return;
    }
    const op = ++this.operacion;
    this._estado.set('enviando');
    this.limpiarTemporizador();
    await this.plugin.stopScan().catch(ignorar);

    const deviceId = telefono.id;
    try {
      this.conectadoA = deviceId;
      await conLimite(this.plugin.connect({ deviceId }), TIEMPO_PASO_MS);
      if (!this.vigente(op)) return;
      // Este plugin no descubre los servicios al conectar
      await conLimite(this.plugin.discoverServices({ deviceId }), TIEMPO_PASO_MS);
      if (!this.vigente(op)) return;
      await conLimite(
        this.plugin.writeCharacteristic({
          deviceId,
          service: SERVICIO_MOVIRD,
          characteristic: CARACTERISTICA_PARQUEO,
          value: parqueoABytes(parqueo),
          type: 'withResponse',
        }),
        TIEMPO_PASO_MS,
      );
      if (this.vigente(op)) {
        this._estado.set('enviado');
      }
    } catch (error) {
      this.fallar(op, error);
    } finally {
      await this.desconectar(deviceId);
    }
  }

  recibir(): Promise<void> {
    if (!this.permitido()) {
      this._estado.set('desactivado');
      return Promise.resolve();
    }
    const op = this.nuevaOperacion();
    return this.enCola(op, async () => {
      if (!(await this.preparar(op, 'peripheral'))) {
        return;
      }
      this.escuchas.push(
        await this.plugin.addListener('gattCharacteristicWriteRequest', (evento) => {
          if (this.vigente(op) && mismoUuid(evento.characteristic, CARACTERISTICA_PARQUEO)) {
            this.alRecibir(evento.value);
          }
        }),
      );
      await this.plugin.addGattService({
        service: SERVICIO_MOVIRD,
        characteristics: [
          {
            uuid: CARACTERISTICA_PARQUEO,
            properties: {
              broadcast: false,
              read: false,
              writeWithoutResponse: false,
              write: true,
              notify: false,
              indicate: false,
              authenticatedSignedWrites: false,
              extendedProperties: false,
            },
          },
        ],
      });
      this.servidorMontado = true;
      if (!this.vigente(op)) {
        return;
      }
      // Sin nombre: con nombre, en Android el plugin le cambia el nombre de Bluetooth al teléfono
      await this.plugin.startAdvertising({ services: [SERVICIO_MOVIRD], includeName: false });
      if (this.vigente(op)) {
        this._estado.set('esperando');
        this.temporizador = setTimeout(() => this.agotarTiempo(op), TIEMPO_RECIBIR_MS);
      }
    });
  }

  detener(): Promise<void> {
    if (!this.permitido()) return Promise.resolve();
    this.operacion++;
    this._estado.set('inactivo');
    this._cercanos.set([]);
    return this.liberar();
  }

  abrirAjustesBluetooth(): Promise<void> {
    return this.plugin.openBluetoothSettings();
  }

  abrirPermisos(): Promise<void> {
    return this.plugin.openAppSettings();
  }

  abrirAjustesUbicacion(): Promise<void> {
    return this.plugin.openLocationSettings();
  }

  private nuevaOperacion(): number {
    this.limpiarTemporizador();
    const op = ++this.operacion;
    this._estado.set('preparando');
    this._cercanos.set([]);
    this._recibido.set(null);
    return op;
  }

  private enCola(op: number, tarea: () => Promise<void>): Promise<void> {
    return this.ponerEnFila(async () => {
      if (!this.vigente(op)) {
        return;
      }
      try {
        await tarea();
      } catch (error) {
        this.fallar(op, error);
      }
    });
  }

  private ponerEnFila(paso: () => Promise<void>): Promise<void> {
    this.cola = this.cola.then(paso).catch((error) => console.warn('Bluetooth:', error));
    return this.cola;
  }

  // Un teléfono es central (busca y envía) o periférico (se anuncia y recibe), no las dos cosas
  private async preparar(op: number, modo: 'central' | 'peripheral'): Promise<boolean> {
    await this.soltarTodo();
    if (!this.vigente(op)) return false;
    // El permiso se pide aquí, cuando la persona va a compartir, y no al abrir la app
    let permiso = (await this.plugin.checkPermissions()).bluetooth;
    if (!this.vigente(op)) return false;
    if (permiso === 'prompt') {
      permiso = await this.autorizar(op);
      if (!this.vigente(op)) return false;
    }
    if (permiso !== 'granted') {
      this._estado.set('sin-permiso');
      this.preferencias.cambiar('bluetooth', false);
      return false;
    }
    this.preferencias.cambiar('bluetooth', true);

    await this.plugin.initialize({ mode: modo, showPowerAlert: false });
    this.adaptadorInicializado = true;
    if (!this.vigente(op)) return false;

    const { enabled } = await this.plugin.isEnabled();
    if (!enabled) {
      this.cambiarSiVigente(op, 'apagado');
      return false;
    }

    if (modo === 'central' && (await this.faltaUbicacion())) {
      this.cambiarSiVigente(op, 'ubicacion-apagada');
      return false;
    }

    this.escuchas.push(
      await this.plugin.addListener('adapterStateChanged', ({ enabled: encendido }) => {
        if (!encendido && ESTADOS_EN_CURSO.includes(this._estado())) {
          this.operacion++;
          this._estado.set('apagado');
          void this.liberar();
        }
      }),
    );
    return this.vigente(op);
  }

  private async autorizar(op: number): Promise<PermisoBluetooth> {
    let permisos = await this.plugin.requestPermissions();
    if (permisos.bluetooth !== 'prompt') return permisos.bluetooth;
    // Android responde con el diálogo ya cerrado: si sigue en «prompt», dijeron que no
    if ((await this.plugin.versionAndroid()) !== null) return 'denied';
    // En iOS el plugin puede responder mientras el diálogo de autorización sigue abierto
    const hasta = Date.now() + TIEMPO_PASO_MS * 3;
    while (permisos.bluetooth === 'prompt' && this.vigente(op) && Date.now() < hasta) {
      await new Promise<void>((resolver) => setTimeout(resolver, 300));
      permisos = await this.plugin.checkPermissions();
    }
    return permisos.bluetooth;
  }

  // Hasta Android 11, buscar con la ubicación apagada no encuentra nada y Android no avisa
  private async faltaUbicacion(): Promise<boolean> {
    const version = await this.plugin.versionAndroid();
    if (version === null || version > 30) {
      return false;
    }
    const { enabled } = await this.plugin.isLocationEnabled();
    return !enabled;
  }

  private agregarCercano(device: BleDevice) {
    const telefono: TelefonoCercano = {
      id: device.deviceId,
      nombre: device.name ?? null,
      senal: device.rssi ?? -100,
    };
    // El más cercano primero
    this._cercanos.update((lista) =>
      [...lista.filter((t) => t.id !== telefono.id), telefono].sort((a, b) => b.senal - a.senal),
    );
  }

  private async terminarBusqueda(op: number) {
    if (!this.vigente(op)) {
      return;
    }
    this.temporizador = undefined;
    await this.plugin.stopScan().catch(ignorar);
    this.cambiarSiVigente(op, 'busqueda-terminada');
  }

  private alRecibir(bytes: readonly number[]) {
    const parqueo = bytesAParqueo(bytes);
    if (!parqueo) {
      return;
    }
    // Con uno basta: se deja de anunciar para que no llegue otro encima
    this.operacion++;
    this._recibido.set(parqueo);
    this._estado.set('recibido');
    void this.liberar();
  }

  private agotarTiempo(op: number) {
    if (!this.vigente(op)) {
      return;
    }
    this.operacion++;
    this._estado.set('tiempo-agotado');
    void this.liberar();
  }

  // Los textos son los del plugin en Android ("Bluetooth is off") e iOS ("not powered on")
  private fallar(op: number, error: unknown) {
    if (!this.vigente(op)) {
      return;
    }
    this.operacion++;
    const mensaje = error instanceof Error ? error.message : String(error);
    if (/permission/i.test(mensaje)) {
      this._estado.set('sin-permiso');
      this.preferencias.cambiar('bluetooth', false);
    } else if (/bluetooth is off|not powered on/i.test(mensaje)) {
      this._estado.set('apagado');
    } else if (/not available/i.test(mensaje)) {
      this._estado.set('no-compatible');
    } else {
      console.warn('Bluetooth:', mensaje);
      this._estado.set('error');
    }
    void this.liberar();
  }

  private vigente(op: number): boolean {
    return op === this.operacion && this.permitido();
  }

  private cambiarSiVigente(op: number, estado: EstadoBluetooth) {
    if (this.vigente(op)) {
      this._estado.set(estado);
    }
  }

  private limpiarTemporizador() {
    clearTimeout(this.temporizador);
    this.temporizador = undefined;
  }

  // Con deviceId solo corta esa conexión, para no cortar la de un envío más nuevo
  private async desconectar(deviceId = this.conectadoA) {
    if (deviceId && deviceId === this.conectadoA) {
      this.conectadoA = null;
      await this.plugin.disconnect({ deviceId }).catch(ignorar);
    }
  }

  private liberar(): Promise<void> {
    this.limpiarTemporizador();
    return this.ponerEnFila(() => this.soltarTodo());
  }

  // Cada paso puede fallar si ya estaba detenido, y no importa
  private async soltarTodo() {
    const escuchas = this.escuchas;
    this.escuchas = [];
    await Promise.all(escuchas.map((escucha) => escucha.remove().catch(ignorar)));

    await this.plugin.stopScan().catch(ignorar);
    await this.plugin.stopAdvertising().catch(ignorar);
    if (this.servidorMontado) {
      this.servidorMontado = false;
      await this.plugin.removeGattService({ service: SERVICIO_MOVIRD }).catch(ignorar);
    }
    await this.desconectar();
  }
}
