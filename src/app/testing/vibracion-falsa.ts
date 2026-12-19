import { Provider } from '@angular/core';
import type { NotificationOptions } from '@capacitor/haptics';
import { PLUGIN_VIBRACION, type PluginVibracion } from '../services/vibracion.service';

export class PluginVibracionFalso implements PluginVibracion {
  readonly vibraciones: (NotificationOptions | undefined)[] = [];

  async notification(opciones?: NotificationOptions): Promise<void> {
    this.vibraciones.push(opciones);
  }
}

export function proveerVibracionFalsa(plugin: PluginVibracionFalso): Provider {
  return { provide: PLUGIN_VIBRACION, useValue: plugin };
}
