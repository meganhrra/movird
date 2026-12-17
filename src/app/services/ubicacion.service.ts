import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import {
  Geolocation,
  type GeolocationPlugin,
  type Position,
  type PositionOptions,
} from '@capacitor/geolocation';
import type { Coordenadas } from '../data/parqueos';

export type EstadoUbicacion =
  'inactivo' | 'buscando' | 'en-vivo' | 'sin-permiso' | 'apagada' | 'sin-senal' | 'error';

export interface Posicion {
  coordenadas: Coordenadas;
  precision: number; // en metros
  altitud: number | null; // en metros
  velocidad: number | null; // en m/s
  rumbo: number | null; // en grados desde el norte
  hora: number; // en milisegundos, como Date.now()
}

// Con menos precisión que esto no se puede saber si llegaste a un parqueo (el radio de Llegaste)
export const PRECISION_BAJA_M = 50;
export const CADA_MS = 5000;

const LECTURA: PositionOptions = {
  enableHighAccuracy: true,
  // En modo avión, Android usa solo el GPS y tarda más
  timeout: 15_000,
  maximumAge: 10_000,
};

export type PluginUbicacion = Pick<
  GeolocationPlugin,
  'checkPermissions' | 'getCurrentPosition' | 'watchPosition' | 'clearWatch'
>;

// Igual que en NetworkService: un objeto simple que las pruebas reemplazan por uno simulado
export const PLUGIN_UBICACION = new InjectionToken<PluginUbicacion>('PLUGIN_UBICACION', {
  providedIn: 'root',
  factory: (): PluginUbicacion => ({
    checkPermissions: () => Geolocation.checkPermissions(),
    getCurrentPosition: (opciones) => Geolocation.getCurrentPosition(opciones),
    watchPosition: (opciones, callback) => Geolocation.watchPosition(opciones, callback),
    clearWatch: (opciones) => Geolocation.clearWatch(opciones),
  }),
});

// Android e iOS devuelven estos códigos (README de @capacitor/geolocation)
const POR_CODIGO: Readonly<Record<string, EstadoUbicacion>> = {
  'OS-PLUG-GLOC-0003': 'sin-permiso',
  'OS-PLUG-GLOC-0008': 'sin-permiso',
  'OS-PLUG-GLOC-0007': 'apagada',
  'OS-PLUG-GLOC-0009': 'apagada',
  'OS-PLUG-GLOC-0017': 'apagada',
  'OS-PLUG-GLOC-0010': 'sin-senal',
};

// El navegador devuelve los de GeolocationPositionError: 1 permiso, 2 sin posición, 3 tiempo agotado
const POR_CODIGO_WEB: Readonly<Record<number, EstadoUbicacion>> = {
  1: 'sin-permiso',
  2: 'sin-senal',
  3: 'sin-senal',
};

export function estadoPorError(error: unknown): EstadoUbicacion {
  const codigo = (error as { code?: unknown } | null)?.code;
  if (typeof codigo === 'string') {
    return POR_CODIGO[codigo] ?? 'error';
  }
  if (typeof codigo === 'number') {
    return POR_CODIGO_WEB[codigo] ?? 'error';
  }
  return 'error';
}

function aPosicion({ coords, timestamp }: Position): Posicion {
  return {
    coordenadas: { lat: coords.latitude, lng: coords.longitude },
    precision: coords.accuracy,
    altitud: coords.altitude ?? null,
    velocidad: coords.speed ?? null,
    rumbo: coords.heading ?? null,
    hora: timestamp,
  };
}

const ignorar = () => undefined;

@Injectable({
  providedIn: 'root',
})
export class UbicacionService {
  private plugin = inject(PLUGIN_UBICACION);

  private _posicion = signal<Posicion | null>(null);
  private _estado = signal<EstadoUbicacion>('inactivo');

  // La última posición se queda aunque después llegue un error
  readonly posicion = this._posicion.asReadonly();
  readonly estado = this._estado.asReadonly();
  readonly precisionBaja = computed(() => (this._posicion()?.precision ?? 0) > PRECISION_BAJA_M);

  // Varias pantallas pueden seguir a la vez (la hoja se abre encima del Mapa), pero el plugin
  // lleva un solo rastreo, al ritmo de la que lo pida más seguido
  private pedidos = new Set<{ cadaMs: number }>();
  private cadaActual: number | null = null;
  private idRastreo: string | null = null;
  private vuelta = 0;
  private cola: Promise<void> = Promise.resolve();

  // Una lectura. Si hace falta, el plugin pide el permiso (en el navegador lo pide el navegador)
  async pedir(): Promise<void> {
    this.buscarSiHaceFalta();
    try {
      this.recibir(await this.plugin.getCurrentPosition(LECTURA));
    } catch (error) {
      this._estado.set(estadoPorError(error));
    }
  }

  // Para Inicio y las listas: lee la posición solo si ya hay permiso, sin mostrar la ventana
  async revisar(): Promise<void> {
    try {
      const permiso = await this.plugin.checkPermissions();
      if (permiso.coarseLocation === 'granted') {
        await this.pedir();
      } else if (permiso.coarseLocation === 'denied') {
        this._estado.set('sin-permiso');
      }
    } catch (error) {
      // En Android falla si la ubicación del teléfono está apagada
      if (estadoPorError(error) === 'apagada') {
        this._estado.set('apagada');
      }
    }
  }

  // Lecturas continuas con watchPosition(). Devuelve la función que las detiene
  seguir(cadaMs = CADA_MS): () => void {
    const pedido = { cadaMs };
    this.pedidos.add(pedido);
    this.buscarSiHaceFalta();
    this.ajustarRastreo();
    return () => {
      if (!this.pedidos.delete(pedido)) {
        return;
      }
      // Si nadie más sigue, ya no se está buscando: queda la última posición, si la hay
      if (this.pedidos.size === 0 && this._estado() === 'buscando') {
        this._estado.set(this._posicion() ? 'en-vivo' : 'inactivo');
      }
      this.ajustarRastreo();
    };
  }

  private buscarSiHaceFalta() {
    if (this._estado() !== 'en-vivo') {
      this._estado.set('buscando');
    }
  }

  private recibir(lectura: Position) {
    const actual = this._posicion();
    // Una lectura suelta puede llegar después de una más nueva del rastreo
    if (actual && lectura.timestamp < actual.hora) {
      return;
    }
    this._posicion.set(aPosicion(lectura));
    this._estado.set('en-vivo');
  }

  private ajustarRastreo() {
    const cadaMs = this.pedidos.size ? Math.min(...[...this.pedidos].map((p) => p.cadaMs)) : null;
    if (cadaMs === this.cadaActual) {
      return;
    }
    this.cadaActual = cadaMs;
    // En fila, para que no queden dos rastreos abiertos si se piden y se detienen muy rápido
    this.cola = this.cola.then(async () => {
      const vuelta = ++this.vuelta;
      if (this.idRastreo !== null) {
        await this.plugin.clearWatch({ id: this.idRastreo }).catch(ignorar);
        this.idRastreo = null;
      }
      if (cadaMs === null || cadaMs !== this.cadaActual) {
        return;
      }
      try {
        this.idRastreo = await this.plugin.watchPosition(
          { ...LECTURA, maximumAge: 0, interval: cadaMs, minimumUpdateInterval: cadaMs },
          (lectura, error) => {
            if (vuelta !== this.vuelta) {
              return;
            }
            if (lectura) {
              this.recibir(lectura);
            } else {
              this._estado.set(estadoPorError(error));
            }
          },
        );
      } catch (error) {
        this._estado.set(estadoPorError(error));
      }
    });
  }
}
