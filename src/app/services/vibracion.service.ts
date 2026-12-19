import { Injectable, InjectionToken, inject } from '@angular/core';
import { Haptics, NotificationType, type HapticsPlugin } from '@capacitor/haptics';

export type PluginVibracion = Pick<HapticsPlugin, 'notification'>;

export const PLUGIN_VIBRACION = new InjectionToken<PluginVibracion>('PLUGIN_VIBRACION', {
  providedIn: 'root',
  factory: (): PluginVibracion => ({
    notification: (opciones) => Haptics.notification(opciones),
  }),
});

@Injectable({
  providedIn: 'root',
})
export class VibracionService {
  private plugin = inject(PLUGIN_VIBRACION);

  // La vibración corta de "listo"; sin vibración en el equipo no pasa nada
  async exito(): Promise<void> {
    await this.plugin.notification({ type: NotificationType.Success }).catch(() => undefined);
  }
}
