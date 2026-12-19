import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { TextToSpeech, type TextToSpeechPlugin } from '@capacitor-community/text-to-speech';
import { AlmacenamientoService } from './almacenamiento.service';

export type PluginVoz = Pick<TextToSpeechPlugin, 'speak' | 'stop' | 'getSupportedLanguages'>;

export const PLUGIN_VOZ = new InjectionToken<PluginVoz>('PLUGIN_VOZ', {
  providedIn: 'root',
  factory: (): PluginVoz => ({
    speak: (opciones) => TextToSpeech.speak(opciones),
    stop: () => TextToSpeech.stop(),
    getSupportedLanguages: () => TextToSpeech.getSupportedLanguages(),
  }),
});

const CLAVE = 'voz';
// No todos los equipos traen el español dominicano; se usa el más parecido que haya
const PREFERIDOS = ['es-DO', 'es-US', 'es-419', 'es-MX'];

// El plugin habla en inglés si no se le pasa el idioma, y en Android y iOS falla si el equipo
// no lo tiene
export function idiomaEspanol(idiomas: string[]): string | null {
  const espanol = idiomas.filter((idioma) => /^es([-_]|$)/i.test(idioma));
  const normal = (idioma: string) => idioma.replace('_', '-').toLowerCase();
  for (const preferido of PREFERIDOS) {
    const encontrado = espanol.find((idioma) => normal(idioma) === preferido.toLowerCase());
    if (encontrado) {
      return encontrado;
    }
  }
  return espanol[0] ?? null;
}

// Lee las indicaciones en voz alta. Si la persona la apaga, queda apagada también para la
// próxima vez
@Injectable({
  providedIn: 'root',
})
export class VozService {
  private plugin = inject(PLUGIN_VOZ);
  private almacenamiento = inject(AlmacenamientoService);

  private _activa = signal(true);
  readonly activa = this._activa.asReadonly();
  private idioma?: Promise<string | null>;

  readonly cargado = this.almacenamiento
    .obtener<boolean>(CLAVE)
    .then((activa) => this._activa.set(activa ?? true));

  async decir(texto: string): Promise<void> {
    try {
      this.idioma ??= this.plugin.getSupportedLanguages().then((r) => idiomaEspanol(r.languages));
      const [idioma] = await Promise.all([this.idioma, this.cargado]);
      if (!idioma) {
        // En el navegador las voces cargan después; se vuelve a buscar en el próximo aviso
        this.idioma = undefined;
        return;
      }
      // Se revisa después de esperar: pudo apagarse mientras tanto
      if (this._activa()) {
        await this.plugin.speak({ text: texto, lang: idioma });
      }
    } catch {
      // Sin voz en el equipo, la guía sigue en pantalla
    }
  }

  callar(): void {
    this.plugin.stop().catch(() => undefined);
  }

  async cambiar(activa: boolean): Promise<void> {
    await this.cargado;
    this._activa.set(activa);
    if (!activa) {
      this.callar();
    }
    await this.almacenamiento.guardar(CLAVE, activa);
  }
}
