import { Injectable, InjectionToken, OnDestroy, computed, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Motion, type AccelListenerEvent } from '@capacitor/motion';
import { PreferenciasPermisosService } from './preferencias-permisos.service';

// Define las operaciones del acelerómetro que necesita nuestro servicio.
export interface PluginMovimiento {
  escuchar(listener: (evento: AccelListenerEvent) => void): Promise<PluginListenerHandle>;
  pedirPermiso?: () => Promise<'granted' | 'denied'>;
}

// Utiliza el acelerómetro real de Capacitor en la aplicación.
export const PLUGIN_MOVIMIENTO = new InjectionToken<PluginMovimiento>('PLUGIN_MOVIMIENTO', {
  providedIn: 'root',
  factory: (): PluginMovimiento => {
    const evento = globalThis.DeviceMotionEvent as
      | (typeof DeviceMotionEvent & {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        })
      | undefined;
    return {
      escuchar: (listener) => Motion.addListener('accel', listener),
      pedirPermiso: evento?.requestPermission?.bind(evento),
    };
  },
});

// Representa los valores de aceleración en los tres ejes del dispositivo.
export interface LecturaMovimiento {
  x: number;
  y: number;
  z: number;
}

@Injectable({
  providedIn: 'root',
})
export class MovimientoService implements OnDestroy {
  private plugin = inject(PLUGIN_MOVIMIENTO);
  private preferencias = inject(PreferenciasPermisosService);

  // Guarda la última lectura recibida del acelerómetro.
  readonly lectura = signal<LecturaMovimiento | null>(null);
  readonly intensidad = computed(() => {
    const lectura = this.lectura();
    return lectura ? Math.hypot(lectura.x, lectura.y, lectura.z) : null;
  });

  // Indica si el acelerómetro está escuchando.
  readonly activo = signal(false);

  readonly permisoPendiente = signal(Boolean(this.plugin.pedirPermiso));
  readonly permisoDenegado = signal(false);
  readonly solicitando = signal(false);
  readonly error = signal<string | null>(null);

  // Indica si se ha detectado una sacudida del dispositivo.
  readonly sacudida = signal(false);
  readonly sacudidasDetectadas = signal(0);

  private escucha?: PluginListenerHandle;
  private vuelta = 0;
  // Lo que eligió la persona. Se recuerda al cerrar la app y vale para todas las pantallas
  readonly habilitado = this.preferencias.movimiento.asReadonly();

  // Cuenta los movimientos bruscos detectados.
  private contadorSacudidas = 0;

  // Guarda el momento de la última sacudida detectada.
  private ultimaSacudida = 0;

  // Indica si el movimiento actual ya fue contabilizado.
  private movimientoDetectado = false;

  // Guarda el temporizador que desactiva la señal de sacudida.
  private temporizadorSacudida?: ReturnType<typeof setTimeout>;

  // Libera el listener cuando Angular destruye el servicio.
  ngOnDestroy(): void {
    void this.detener();
  }

  // Inicia la lectura del acelerómetro y guarda cada valor recibido.
  async iniciar(
    desdeUnaPulsacion = false,
    escuchar = true,
    confirmar?: () => Promise<boolean>,
  ): Promise<boolean> {
    if (this.activo()) return true;
    if (this.solicitando()) return false;
    // El iPhone olvida el permiso al cerrar la app. Sin un toque no puede preguntar, pero si
    // todavía lo recuerda responde que sí
    const enSilencio = this.permisoPendiente() && !desdeUnaPulsacion;
    if (enSilencio && !this.habilitado()) return false;

    const vuelta = ++this.vuelta;
    this.solicitando.set(true);
    this.permisoDenegado.set(false);
    this.error.set(null);

    try {
      // WebKit exige que el permiso se pida desde una acción directa del usuario.
      if ((desdeUnaPulsacion || enSilencio) && this.plugin.pedirPermiso) {
        const permiso = enSilencio
          ? await this.plugin.pedirPermiso().catch(() => null)
          : await this.plugin.pedirPermiso();
        if (vuelta !== this.vuelta) return false;
        if (enSilencio && permiso !== 'granted') {
          if (permiso === 'denied') this.preferencias.cambiar('movimiento', false);
          return false;
        }
        if (permiso !== 'granted') {
          this.permisoPendiente.set(true);
          this.permisoDenegado.set(true);
          this.error.set('Falta el permiso. Actívalo otra vez o revisa los ajustes del teléfono.');
          return false;
        }
        this.permisoPendiente.set(false);
      }

      // La confirmación explícita se hace después de consultar WebKit y antes de leer el sensor.
      if (confirmar && !(await confirmar())) return false;
      if (vuelta !== this.vuelta) return false;
      if (!escuchar) return true;

      const escucha = await this.plugin.escuchar((evento) => {
        if (vuelta === this.vuelta) this.procesarLectura(evento.accelerationIncludingGravity);
      });

      // La página puede haber salido antes de que termine el permiso o se abra el listener.
      if (vuelta !== this.vuelta) {
        await escucha.remove();
        return false;
      }
      this.escucha = escucha;
      this.activo.set(true);
      return true;
    } catch (error) {
      console.error('Error al iniciar el acelerómetro:', error);
      if (vuelta === this.vuelta) {
        this.error.set('No se pudo activar el sensor. Inténtalo de nuevo.');
        this.activo.set(false);
      }
      return false;
    } finally {
      if (vuelta === this.vuelta) this.solicitando.set(false);
    }
  }

  reanudar(): void {
    if (this.habilitado()) void this.iniciar();
  }

  async activar(escuchar = true, confirmar?: () => Promise<boolean>): Promise<boolean> {
    if (!(await this.iniciar(true, escuchar, confirmar))) {
      if (this.permisoDenegado()) this.preferencias.cambiar('movimiento', false);
      return false;
    }
    this.preferencias.cambiar('movimiento', true);
    return true;
  }

  async desactivar(): Promise<void> {
    this.preferencias.cambiar('movimiento', false);
    await this.detener();
  }

  // Analiza las lecturas para identificar movimientos bruscos.
  private procesarLectura(lectura: LecturaMovimiento): void {
    // Algunos dispositivos envían eventos sin datos de aceleración.
    if (!lectura || ![lectura.x, lectura.y, lectura.z].every(Number.isFinite)) return;
    // DeviceMotionEventAcceleration expone los ejes mediante getters del navegador.
    // Se conserva una lectura propia para que las instantáneas tengan los tres valores.
    this.lectura.set({ x: lectura.x, y: lectura.y, z: lectura.z });

    // Calcula la intensidad total del movimiento en los tres ejes.
    const intensidad = this.intensidad() ?? 0;

    // Comprueba si se detectó un nuevo pico de movimiento.
    if (intensidad > 20 && !this.movimientoDetectado) {
      this.movimientoDetectado = true;

      // Registra el momento en que ocurrió el movimiento.
      const ahora = Date.now();

      // Evita contar movimientos demasiado cercanos.
      if (ahora - this.ultimaSacudida < 150) return;

      // Reinicia el contador si pasó más de un segundo.
      if (ahora - this.ultimaSacudida > 1000) {
        this.contadorSacudidas = 0;
      }

      this.ultimaSacudida = ahora;
      this.contadorSacudidas++;

      // Dos movimientos bruscos activan la señal.
      if (this.contadorSacudidas >= 2) {
        this.sacudida.set(true);
        this.sacudidasDetectadas.update((cantidad) => cantidad + 1);
        this.contadorSacudidas = 0;

        // Cancela el temporizador anterior si todavía existe.
        if (this.temporizadorSacudida) {
          clearTimeout(this.temporizadorSacudida);
        }

        // Mantiene el aviso visible durante dos segundos desde la última detección.
        this.temporizadorSacudida = setTimeout(() => {
          this.sacudida.set(false);
          this.temporizadorSacudida = undefined;
        }, 2000);
      }
    }

    // Permite detectar otro movimiento cuando el teléfono se estabilice.
    if (intensidad <= 20) {
      this.movimientoDetectado = false;
    }
  }
  // Detiene el acelerómetro y reinicia el estado de detección.
  async detener(): Promise<void> {
    this.vuelta++;
    const escucha = this.escucha;
    this.escucha = undefined;
    this.solicitando.set(false);
    this.lectura.set(null);
    this.error.set(null);
    this.permisoDenegado.set(false);

    // Reinicia el contador de movimientos bruscos.
    this.contadorSacudidas = 0;
    this.ultimaSacudida = 0;
    this.movimientoDetectado = false;

    // Desactiva cualquier sacudida pendiente.
    this.sacudida.set(false);

    // Cancela el temporizador pendiente.
    if (this.temporizadorSacudida) {
      clearTimeout(this.temporizadorSacudida);
      this.temporizadorSacudida = undefined;
    }

    // Indica que el acelerómetro está apagado.
    this.activo.set(false);
    try {
      await escucha?.remove();
    } catch (error) {
      console.error('Error al detener el acelerómetro:', error);
    }
  }
}
