import { Provider } from '@angular/core';
import { AlmacenamientoService } from '../services/almacenamiento.service';

// Guarda en memoria para que las pruebas no dependan del almacenamiento del navegador
export class AlmacenamientoFalso {
  readonly datos = new Map<string, unknown>();

  async obtener<T>(clave: string): Promise<T | null> {
    return (this.datos.get(clave) as T) ?? null;
  }

  async guardar<T>(clave: string, valor: T): Promise<void> {
    this.datos.set(clave, valor);
  }

  async borrarTodo(): Promise<void> {
    this.datos.clear();
  }
}

export function proveerAlmacenamientoFalso(): Provider {
  return { provide: AlmacenamientoService, useClass: AlmacenamientoFalso };
}
