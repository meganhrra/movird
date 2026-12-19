import { Injectable, InjectionToken, inject } from '@angular/core';
import { KeepAwake, type KeepAwakePlugin } from '@capacitor-community/keep-awake';

export type PluginPantalla = Pick<KeepAwakePlugin, 'keepAwake' | 'allowSleep'>;

export const PLUGIN_PANTALLA = new InjectionToken<PluginPantalla>('PLUGIN_PANTALLA', {
  providedIn: 'root',
  factory: (): PluginPantalla => ({
    keepAwake: () => KeepAwake.keepAwake(),
    allowSleep: () => KeepAwake.allowSleep(),
  }),
});

// Mientras guía, la pantalla no se apaga sola
@Injectable({
  providedIn: 'root',
})
export class PantallaService {
  private plugin = inject(PLUGIN_PANTALLA);

  // En los navegadores sin Screen Wake Lock el plugin falla; la guía sigue igual
  async mantenerEncendida(): Promise<void> {
    await this.plugin.keepAwake().catch(() => undefined);
  }

  async dejarApagar(): Promise<void> {
    await this.plugin.allowSleep().catch(() => undefined);
  }
}
