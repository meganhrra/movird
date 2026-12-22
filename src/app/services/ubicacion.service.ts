import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';
import {
  Geolocation,
  type GeolocationPlugin,
  type Position,
  type PositionOptions,
} from '@capacitor/geolocation';
import type { Coordenadas } from '../data/parqueos';
import { PreferenciasPermisosService } from './preferencias-permisos.service';

export type EstadoUbicacion =
  | 'inactivo'
  | 'buscando'
  | 'en-vivo'
  | 'sin-permiso'
  | 'apagada'
  | 'sin-senal'
  | 'error'
  | 'desactivada';

export function sinAccesoAUbicacion(estado: EstadoUbicacion): boolean {
  return estado === 'desactivada' || estado === 'sin-permiso' || estado === 'apagada';
}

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
> &
  Partial<Pick<GeolocationPlugin, 'requestPermissions'>>;

// Igual que en NetworkService: un objeto simple que las pruebas reemplazan por uno simulado
// Avisa cada vez que la persona vuelve a la app (por ejemplo, desde los ajustes del teléfono)
export const AL_VOLVER_A_LA_APP = new InjectionToken<
  (alVolver: () => void) => Promise<PluginListenerHandle>
>('AL_VOLVER_A_LA_APP', {
  providedIn: 'root',
  factory: () => (alVolver) => App.addListener('resume', alVolver),
});

export const PLUGIN_UBICACION = new InjectionToken<PluginUbicacion>('PLUGIN_UBICACION', {
  providedIn: 'root',
  factory: (): PluginUbicacion => ({
    checkPermissions: () => Geolocation.checkPermissions(),
    requestPermissions: Capacitor.isNativePlatform()
      ? () => Geolocation.requestPermissions()
      : undefined,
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

// Sin velocidad o rumbo, el iPhone manda −1 y algunos navegadores NaN
function siSeConoce(valor: number | null | undefined): number | null {
  return valor !== null && valor !== undefined && valor >= 0 ? valor : null;
}

function aPosicion({ coords, timestamp }: Position): Posicion {
  return {
    coordenadas: { lat: coords.latitude, lng: coords.longitude },
    precision: coords.accuracy,
    altitud: coords.altitude ?? null,
    velocidad: siSeConoce(coords.speed),
    rumbo: siSeConoce(coords.heading),
    hora: timestamp,
  };
}

const ignorar = () => undefined;

@Injectable({
  providedIn: 'root',
})
export class UbicacionService {
  private plugin = inject(PLUGIN_UBICACION);
  private preferencias = inject(PreferenciasPermisosService);
  readonly permitida = this.preferencias.ubicacion.asReadonly();

  private _posicion = signal<Posicion | null>(null);
  private _estado = signal<EstadoUbicacion>(this.permitida() ? 'inactivo' : 'desactivada');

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
  private revisionPermiso = 0;
  private permisoEnCurso: number | null = null;
  // Tras un error el rastreo puede quedar detenido, aunque después se consiga la ubicación
  private rastreoConError = false;

  constructor() {
    // Si dio el permiso o encendió la ubicación en los ajustes, todas las pantallas lo ven al
    // volver, no solo Configuración
    const escucha = inject(AL_VOLVER_A_LA_APP)(() => {
      if (this.estado() === 'sin-permiso' || this.estado() === 'apagada') {
        void this.revisarPermiso().then(() => this.revisar());
      }
    });
    inject(DestroyRef).onDestroy(() => void escucha.then((e) => e.remove()));
  }
  private cola: Promise<void> = Promise.resolve();

  async cambiarPermiso(permitida: boolean): Promise<void> {
    this.preferencias.cambiar('ubicacion', permitida);
    this.revisionPermiso++;
    if (!permitida) {
      this.permisoEnCurso = null;
      this._posicion.set(null);
      this._estado.set('desactivada');
      this.vuelta++;
      this.ajustarRastreo();
      await this.cola;
      return;
    }
    this._estado.set('inactivo');
    const revision = this.revisionPermiso;
    if (this.plugin.requestPermissions) {
      // Un checkPermissions durante el diálogo puede devolver todavía "prompt".
      // Suspende las lecturas hasta que la autorización real termine.
      this.permisoEnCurso = revision;
      this.ajustarRastreo();
      try {
        const permiso = await this.plugin.requestPermissions();
        if (revision !== this.revisionPermiso) return;
        if (permiso.coarseLocation !== 'granted' && permiso.location !== 'granted') {
          this.preferencias.cambiar('ubicacion', false);
          this._estado.set('sin-permiso');
          return;
        }
      } catch (error) {
        if (revision !== this.revisionPermiso) return;
        this._estado.set(estadoPorError(error));
        this.preferencias.cambiar('ubicacion', false);
        return;
      } finally {
        if (this.permisoEnCurso === revision) {
          this.permisoEnCurso = null;
          this.ajustarRastreo();
        }
      }
    } else {
      // En la web la petición explícita se realiza con getCurrentPosition.
      this.buscarSiHaceFalta();
      await this.leer(revision);
      if (revision !== this.revisionPermiso) return;
      if (this._estado() === 'sin-permiso') this.preferencias.cambiar('ubicacion', false);
    }
    if (this.permitida()) this.ajustarRastreo();
  }

  // Actualiza la autorización al volver de los ajustes del dispositivo, sin pedir una posición.
  async revisarPermiso(): Promise<void> {
    if (this.permisoEnCurso !== null) return;
    const revision = this.revisionPermiso;
    if (this.permitida()) {
      if ((await this.comprobarPermiso(revision)) && this.estado() === 'apagada') {
        this._estado.set('inactivo');
      }
      return;
    }
    if (this.estado() !== 'sin-permiso' && this.estado() !== 'apagada') return;
    try {
      const permiso = await this.plugin.checkPermissions();
      if (
        revision === this.revisionPermiso &&
        (permiso.location === 'granted' || permiso.coarseLocation === 'granted')
      ) {
        this._estado.set('desactivada');
      }
    } catch {
      // La ubicación puede seguir apagada en el sistema.
    }
  }

  // Una lectura solo con permiso vigente. La autorización se solicita en Configuración.
  async pedir(): Promise<void> {
    if (!this.permitida() || this.permisoEnCurso !== null) return;
    const revision = this.revisionPermiso;
    this.buscarSiHaceFalta();
    if (await this.comprobarPermiso(revision)) await this.leer(revision);
  }

  private async leer(revision: number): Promise<void> {
    try {
      const lectura = await this.plugin.getCurrentPosition(LECTURA);
      if (revision === this.revisionPermiso && this.permitida()) {
        this.recibir(lectura);
        if (this.rastreoConError && this.pedidos.size > 0) {
          this.cadaActual = null;
          this.ajustarRastreo();
        }
      }
    } catch (error) {
      if (revision !== this.revisionPermiso || !this.permitida()) return;
      this.informarError(error);
    }
  }

  // Para Inicio y las listas: lee la posición solo si ya hay permiso, sin mostrar la ventana
  async revisar(): Promise<void> {
    if (!this.permitida() || this.permisoEnCurso !== null) return;
    const revision = this.revisionPermiso;
    if (await this.comprobarPermiso(revision, true)) {
      this.buscarSiHaceFalta();
      await this.leer(revision);
    }
  }

  private async comprobarPermiso(revision: number, silencioso = false): Promise<boolean> {
    if (this.permisoEnCurso !== null) return false;
    try {
      const permiso = await this.plugin.checkPermissions();
      if (revision !== this.revisionPermiso || !this.permitida() || this.permisoEnCurso !== null)
        return false;
      if (permiso.coarseLocation === 'granted' || permiso.location === 'granted') return true;
      // Safari sigue diciendo «prompt» después de permitirla: vale que ya se haya leído
      if (!this.plugin.requestPermissions && permiso.location === 'prompt' && this._posicion()) {
        return true;
      }
      this.bloquearPorPermiso();
    } catch (error) {
      if (
        revision === this.revisionPermiso &&
        this.permitida() &&
        (!silencioso || estadoPorError(error) === 'apagada')
      )
        this.informarError(error);
    }
    return false;
  }

  private bloquearPorPermiso() {
    this.preferencias.cambiar('ubicacion', false);
    this.revisionPermiso++;
    this.vuelta++;
    this._posicion.set(null);
    this._estado.set('sin-permiso');
    this.ajustarRastreo();
  }

  private informarError(error: unknown) {
    const estado = estadoPorError(error);
    if (estado === 'sin-permiso') this.bloquearPorPermiso();
    else this._estado.set(estado);
  }

  // Lecturas continuas con watchPosition(). Devuelve la función que las detiene
  seguir(cadaMs = CADA_MS): () => void {
    const pedido = { cadaMs };
    this.pedidos.add(pedido);
    if (this.permitida() && this.permisoEnCurso === null) this.buscarSiHaceFalta();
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
    const cadaMs =
      this.permitida() && this.permisoEnCurso === null && this.pedidos.size
        ? Math.min(...[...this.pedidos].map((p) => p.cadaMs))
        : null;
    if (cadaMs === this.cadaActual) {
      return;
    }
    this.cadaActual = cadaMs;
    this.rastreoConError = false;
    // En fila, para que no queden dos rastreos abiertos si se piden y se detienen muy rápido
    this.cola = this.cola.then(async () => {
      const vuelta = ++this.vuelta;
      if (this.idRastreo !== null) {
        await this.plugin.clearWatch({ id: this.idRastreo }).catch(ignorar);
        this.idRastreo = null;
      }
      if (!this.permitida() || cadaMs === null || cadaMs !== this.cadaActual) {
        return;
      }
      if (
        !(await this.comprobarPermiso(this.revisionPermiso)) ||
        vuelta !== this.vuelta ||
        cadaMs !== this.cadaActual
      ) {
        // Con la ubicación apagada ni siquiera llega a empezar
        if (vuelta === this.vuelta) this.rastreoConError = true;
        return;
      }
      try {
        this.idRastreo = await this.plugin.watchPosition(
          { ...LECTURA, maximumAge: 0, interval: cadaMs, minimumUpdateInterval: cadaMs },
          (lectura, error) => {
            if (!this.permitida() || vuelta !== this.vuelta) {
              return;
            }
            if (lectura) {
              this.rastreoConError = false;
              this.recibir(lectura);
            } else {
              this.rastreoConError = true;
              this.informarError(error);
            }
          },
        );
      } catch (error) {
        if (this.permitida() && vuelta === this.vuelta) {
          this.rastreoConError = true;
          this.informarError(error);
        }
      }
    });
  }
}
