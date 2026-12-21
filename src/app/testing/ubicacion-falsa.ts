import { Provider, computed, signal } from '@angular/core';
import type { PermissionState } from '@capacitor/core';
import type { Position, PositionOptions, WatchPositionCallback } from '@capacitor/geolocation';
import type { Coordenadas } from '../data/parqueos';
import {
  CADA_MS,
  PLUGIN_UBICACION,
  PRECISION_BAJA_M,
  UbicacionService,
  type EstadoUbicacion,
  type PluginUbicacion,
  type Posicion,
} from '../services/ubicacion.service';

export function lecturaDePrueba(lat: number, lng: number, precision = 8, hora = 1000): Position {
  return {
    timestamp: hora,
    coords: {
      latitude: lat,
      longitude: lng,
      accuracy: precision,
      altitude: null,
      altitudeAccuracy: null,
      speed: null,
      heading: null,
      magneticHeading: null,
      trueHeading: null,
      headingAccuracy: null,
      course: null,
    },
  };
}

// Plugin simulado para probar UbicacionService: cada prueba decide el permiso, la lectura y los errores
export class PluginUbicacionFalso implements PluginUbicacion {
  permiso: PermissionState = 'granted';
  // En Android 12 o más nuevo se puede dar solo la ubicación aproximada
  soloAproximada = false;
  errorAlRevisar: unknown = null;
  lectura: Position = lecturaDePrueba(19.45003, -70.69638);
  errorAlLeer: unknown = null;
  errorAlRastrear: unknown = null;

  readonly lecturasPedidas: PositionOptions[] = [];
  readonly rastreosAbiertos: PositionOptions[] = [];
  readonly rastreosCerrados: string[] = [];
  private rastreos = new Map<string, WatchPositionCallback>();
  private cerrados = new Map<string, WatchPositionCallback>();
  private siguienteId = 1;

  checkPermissions: PluginUbicacion['checkPermissions'] = async () => {
    if (this.errorAlRevisar) {
      throw this.errorAlRevisar;
    }
    return {
      location: this.soloAproximada ? 'denied' : this.permiso,
      coarseLocation: this.permiso,
    };
  };

  getCurrentPosition: PluginUbicacion['getCurrentPosition'] = async (opciones) => {
    this.lecturasPedidas.push(opciones ?? {});
    if (this.errorAlLeer) {
      throw this.errorAlLeer;
    }
    return this.lectura;
  };

  watchPosition: PluginUbicacion['watchPosition'] = async (opciones, callback) => {
    if (this.errorAlRastrear) {
      throw this.errorAlRastrear;
    }
    const id = String(this.siguienteId++);
    this.rastreos.set(id, callback);
    this.rastreosAbiertos.push(opciones);
    return id;
  };

  clearWatch: PluginUbicacion['clearWatch'] = async ({ id }) => {
    const callback = this.rastreos.get(id);
    if (callback) {
      this.cerrados.set(id, callback);
    }
    this.rastreos.delete(id);
    this.rastreosCerrados.push(id);
  };

  // Lo que el GPS le manda a los rastreos abiertos
  emitir(lectura: Position | null, error?: unknown) {
    for (const callback of this.rastreos.values()) {
      callback(lectura, error);
    }
  }

  // Una lectura que el teléfono ya había mandado cuando se cerró el rastreo
  emitirTarde(lectura: Position) {
    for (const callback of this.cerrados.values()) {
      callback(lectura);
    }
  }

  cantidadDeRastreos(): number {
    return this.rastreos.size;
  }
}

export function proveerPluginUbicacionFalso(plugin: PluginUbicacionFalso): Provider {
  return { provide: PLUGIN_UBICACION, useValue: plugin };
}

export function posicionDePrueba(coordenadas: Coordenadas, precision = 8): Posicion {
  return { coordenadas, precision, altitud: null, velocidad: null, rumbo: null, hora: 1000 };
}

// Reemplaza a UbicacionService en las pruebas de pantallas y componentes. Cada prueba cambia
// la posición y el estado a mano; la app siempre usa el GPS real
export class UbicacionFalsa implements Pick<
  UbicacionService,
  'posicion' | 'estado' | 'precisionBaja' | 'pedir' | 'revisar' | 'revisarPermiso' | 'seguir'
> {
  readonly posicion = signal<Posicion | null>(null);
  readonly estado = signal<EstadoUbicacion>('inactivo');
  readonly precisionBaja = computed(() => (this.posicion()?.precision ?? 0) > PRECISION_BAJA_M);

  vecesPedida = 0;
  vecesRevisada = 0;
  readonly seguimientos: { cadaMs: number; activo: boolean }[] = [];

  async pedir(): Promise<void> {
    this.vecesPedida++;
  }

  revisarPermiso(): Promise<void> {
    return Promise.resolve();
  }

  async revisar(): Promise<void> {
    this.vecesRevisada++;
  }

  seguir(cadaMs = CADA_MS): () => void {
    const seguimiento = { cadaMs, activo: true };
    this.seguimientos.push(seguimiento);
    return () => {
      seguimiento.activo = false;
    };
  }

  siguiendo(): boolean {
    return this.seguimientos.some((s) => s.activo);
  }
}

export function proveerUbicacionFalsa(): Provider {
  return { provide: UbicacionService, useClass: UbicacionFalsa };
}
