import { Injectable, computed, inject, signal } from '@angular/core';
import { FAVORITOS_INICIALES, PARQUEOS } from '../data/parqueos';
import { AlmacenamientoService } from './almacenamiento.service';

const CLAVE = 'favoritos';

@Injectable({
  providedIn: 'root',
})
export class FavoritosService {
  private almacenamiento = inject(AlmacenamientoService);

  private ids = signal<ReadonlySet<number>>(new Set(FAVORITOS_INICIALES));

  // En el mismo orden del catálogo, así "Deshacer" devuelve el parqueo a su lugar
  readonly lista = computed(() => PARQUEOS.filter((p) => this.ids().has(p.id)));

  readonly cargado = this.cargar();

  esFavorito(id: number): boolean {
    return this.ids().has(id);
  }

  async cambiar(id: number, favorito: boolean): Promise<void> {
    // Si se cambia algo antes de terminar de cargar, la carga no debe pisar el cambio
    await this.cargado;

    const nuevos = new Set(this.ids());
    if (favorito) {
      nuevos.add(id);
    } else {
      nuevos.delete(id);
    }
    this.ids.set(nuevos);
    await this.almacenamiento.guardar(CLAVE, [...nuevos]);
  }

  private async cargar(): Promise<void> {
    const guardados = await this.almacenamiento.obtener<number[]>(CLAVE);
    if (guardados) {
      this.ids.set(new Set(guardados));
    }
  }
}
