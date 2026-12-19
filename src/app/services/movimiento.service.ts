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

  // Se ejecuta cuando Angular destruye el servicio.
ngOnDestroy(): void {
  void this.escucha?.remove();
}


// Inicia la lectura del acelerómetro y guarda cada valor recibido.
async iniciar(): Promise<void> {
  if (this.activo()) return;

  try {
    this.escucha = await this.plugin.escuchar((evento) => {
      this.lectura.set(evento.accelerationIncludingGravity);
    });

    this.activo.set(true);
  } catch (error) {
    console.error('Error al iniciar el acelerómetro:', error);
    this.activo.set(false);
  }
}
// Detiene la lectura del acelerómetro y libera el listener.
async detener(): Promise<void> {
  await this.escucha?.remove();
  this.escucha = undefined;
  this.activo.set(false);
}
}