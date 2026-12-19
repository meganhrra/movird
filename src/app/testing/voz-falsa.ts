import { Provider } from '@angular/core';
import type { TTSOptions } from '@capacitor-community/text-to-speech';
import { PLUGIN_VOZ, type PluginVoz } from '../services/voz.service';

// Anota lo que se leyó en vez de hablar
export class PluginVozFalso implements PluginVoz {
  idiomas = ['en-US', 'es-ES', 'es-US'];
  readonly dichos: TTSOptions[] = [];
  callado = 0;

  async speak(opciones: TTSOptions): Promise<void> {
    this.dichos.push(opciones);
  }

  async stop(): Promise<void> {
    this.callado++;
  }

  async getSupportedLanguages(): Promise<{ languages: string[] }> {
    return { languages: this.idiomas };
  }
}

export function proveerVozFalsa(plugin: PluginVozFalso): Provider {
  return { provide: PLUGIN_VOZ, useValue: plugin };
}
