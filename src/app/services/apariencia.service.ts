import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type ModoApariencia = 'sistema' | 'claro' | 'oscuro';
const CLAVE = 'movird.apariencia';
const AparienciaNativa = registerPlugin<{
  establecer(opciones: { modo: ModoApariencia }): Promise<void>;
}>('AparienciaMoviRD');

// Claro hasta que la persona elija otra cosa en Configuración
function leerModo(): ModoApariencia {
  try {
    const modo = localStorage.getItem(CLAVE);
    return modo === 'sistema' || modo === 'oscuro' ? modo : 'claro';
  } catch {
    return 'claro';
  }
}

@Injectable({ providedIn: 'root' })
export class AparienciaService {
  private documento = inject(DOCUMENT);
  private destruir = inject(DestroyRef);
  private media = this.documento.defaultView?.matchMedia('(prefers-color-scheme: dark)');
  private oscuroSistema = signal(this.media?.matches ?? false);
  private preferencia = signal<ModoApariencia>(leerModo());

  readonly modo = this.preferencia.asReadonly();
  readonly oscuro = computed(
    () => this.modo() === 'oscuro' || (this.modo() === 'sistema' && this.oscuroSistema()),
  );

  constructor() {
    this.aplicar();
    const actualizarSistema = (evento: MediaQueryListEvent) => {
      this.oscuroSistema.set(evento.matches);
      if (this.modo() === 'sistema') this.aplicar();
    };
    this.media?.addEventListener('change', actualizarSistema);
    this.destruir.onDestroy(() => {
      this.media?.removeEventListener('change', actualizarSistema);
    });
  }

  cambiar(modo: ModoApariencia): void {
    this.preferencia.set(modo);
    try {
      localStorage.setItem(CLAVE, modo);
    } catch (error) {
      console.warn('No se pudo guardar la apariencia de MoviRD', error);
    }
    this.aplicar();
  }

  private aplicar(): void {
    const oscuro = this.oscuro();
    this.documento.documentElement.classList.toggle('ion-palette-dark', oscuro);
    if (Capacitor.isNativePlatform()) {
      void this.aplicarNativa();
    }
  }

  private async aplicarNativa(): Promise<void> {
    const modo = this.modo();
    try {
      if (Capacitor.isPluginAvailable('AparienciaMoviRD'))
        await AparienciaNativa.establecer({ modo });
      if (this.modo() !== modo) return;
      const estilo =
        modo === 'sistema' ? Style.Default : modo === 'oscuro' ? Style.Dark : Style.Light;
      await StatusBar.setStyle({ style: estilo });
    } catch {
      // La apariencia de la interfaz web sigue activa si un plugin nativo no está disponible.
    }
  }
}
