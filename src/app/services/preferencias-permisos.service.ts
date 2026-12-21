import { Injectable, signal } from '@angular/core';

const CLAVE = 'movird.permisos';

interface PreferenciasPermisos {
  ubicacion: boolean;
  bluetooth: boolean | null; // null: todavía no se ha preguntado
  bienvenidaCompleta: boolean;
}

function leer(): PreferenciasPermisos {
  try {
    const guardadas = JSON.parse(
      localStorage.getItem(CLAVE) ?? '{}',
    ) as Partial<PreferenciasPermisos>;
    return {
      ubicacion: guardadas.ubicacion ?? true,
      bluetooth: guardadas.bluetooth ?? null,
      bienvenidaCompleta: guardadas.bienvenidaCompleta ?? false,
    };
  } catch {
    return { ubicacion: true, bluetooth: null, bienvenidaCompleta: false };
  }
}

@Injectable({ providedIn: 'root' })
export class PreferenciasPermisosService {
  private inicial = leer();
  readonly ubicacion = signal(this.inicial.ubicacion);
  readonly bluetooth = signal(this.inicial.bluetooth);
  readonly bienvenidaCompleta = signal(this.inicial.bienvenidaCompleta);

  cambiar(tipo: 'ubicacion' | 'bluetooth', permitido: boolean): void {
    this[tipo].set(permitido);
    this.guardar();
  }

  olvidarBluetooth(): void {
    this.bluetooth.set(null);
    this.guardar();
  }

  completarBienvenida(): void {
    this.bienvenidaCompleta.set(true);
    this.guardar();
  }

  private guardar(): void {
    try {
      localStorage.setItem(
        CLAVE,
        JSON.stringify({
          ubicacion: this.ubicacion(),
          bluetooth: this.bluetooth(),
          bienvenidaCompleta: this.bienvenidaCompleta(),
        }),
      );
    } catch (error) {
      console.warn('No se pudieron guardar las preferencias de permisos', error);
    }
  }
}
