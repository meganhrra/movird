import { Injectable, inject, signal } from '@angular/core';
import { AlmacenamientoService } from './almacenamiento.service';

const CLAVE = 'pendientes';

export const MENSAJE_SIN_CONEXION = 'Estás sin conexión, tus datos se guardarán localmente.';

// Id del parqueo -> si quedó como favorito o no
export type Pendientes = Readonly<Record<number, boolean>>;

@Injectable({
  providedIn: 'root',
})
export class SincronizacionService {
  private almacenamiento = inject(AlmacenamientoService);

  // Se guarda el estado final de cada parqueo y no cada toque: si alguien marca y desmarca
  // el mismo favorito sin conexión, al servidor solo le llega el último valor
  private _pendientes = signal<Pendientes>({});
  readonly pendientes = this._pendientes.asReadonly();

  readonly cargado = this.cargar();

  async agregar(id: number, favorito: boolean): Promise<void> {
    await this.cargado;
    this._pendientes.update((pendientes) => ({ ...pendientes, [id]: favorito }));
    // La cola también va al almacenamiento para no perderla si se cierra la app sin conexión
    await this.almacenamiento.guardar(CLAVE, this._pendientes());
  }

  private async cargar(): Promise<void> {
    const guardados = await this.almacenamiento.obtener<Pendientes>(CLAVE);
    if (guardados) {
      this._pendientes.set(guardados);
    }
  }
}
