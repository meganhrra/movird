import { Injectable, InjectionToken, OnDestroy, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Motion, type AccelListenerEvent } from '@capacitor/motion';

// Define las operaciones del acelerómetro que necesita nuestro servicio.
export interface PluginMovimiento {
  escuchar(listener: (evento: AccelListenerEvent) => void): Promise<PluginListenerHandle>;
}

// Utiliza el acelerómetro real de Capacitor en la aplicación.
export const PLUGIN_MOVIMIENTO = new InjectionToken<PluginMovimiento>('PLUGIN_MOVIMIENTO', {
  providedIn: 'root',
  factory: (): PluginMovimiento => ({
    escuchar: (listener) => Motion.addListener('accel', listener),
  }),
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

  // Guarda la última lectura recibida del acelerómetro.
  readonly lectura = signal<LecturaMovimiento>({ x: 0, y: 0, z: 0 });

  // Indica si el acelerómetro está escuchando.
  readonly activo = signal(false);

  // Indica si se ha detectado una sacudida del dispositivo.
  readonly sacudida = signal(false);

  private escucha?: PluginListenerHandle;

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
  async iniciar(): Promise<void> {
    if (this.activo()) return;

    try {
      this.escucha = await this.plugin.escuchar((evento) => {
        this.procesarLectura(evento.accelerationIncludingGravity);
      });

      this.activo.set(true);
    } catch (error) {
      console.error('Error al iniciar el acelerómetro:', error);
      this.activo.set(false);
    }
  }
  // Analiza las lecturas para identificar movimientos bruscos.
  private procesarLectura(lectura: LecturaMovimiento): void {
    this.lectura.set(lectura);

    // Calcula la intensidad total del movimiento en los tres ejes.
    const intensidad = Math.sqrt(lectura.x ** 2 + lectura.y ** 2 + lectura.z ** 2);

    // Comprueba si se detectó un nuevo pico de movimiento.
    if (intensidad > 20 && !this.movimientoDetectado) {
      this.movimientoDetectado = true;

      // Registra el momento en que ocurrió el movimiento.
      const ahora = Date.now();

      // Evita contar movimientos demasiado cercanos.
      if (ahora - this.ultimaSacudida < 300) return;

      // Reinicia el contador si pasó más de un segundo.
      if (ahora - this.ultimaSacudida > 1000) {
        this.contadorSacudidas = 0;
      }

      this.ultimaSacudida = ahora;
      this.contadorSacudidas++;

      // Dos movimientos bruscos activan la señal.
      if (this.contadorSacudidas >= 2) {
        this.sacudida.set(true);
        this.contadorSacudidas = 0;

        // Cancela el temporizador anterior si todavía existe.
        if (this.temporizadorSacudida) {
          clearTimeout(this.temporizadorSacudida);
        }

        // Desactiva la señal después de un segundo.
        this.temporizadorSacudida = setTimeout(() => {
          this.sacudida.set(false);
          this.temporizadorSacudida = undefined;
        }, 1000);
      }
    }

    // Permite detectar otro movimiento cuando el teléfono se estabilice.
    if (intensidad <= 20) {
      this.movimientoDetectado = false;
    }
  }
  // Detiene el acelerómetro y reinicia el estado de detección.
  async detener(): Promise<void> {
    await this.escucha?.remove();
    this.escucha = undefined;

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
  }
}
