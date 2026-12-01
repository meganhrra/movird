import { Injectable, computed, inject, signal } from '@angular/core';
import { FAVORITOS_INICIALES, PARQUEOS } from '../data/parqueos';
import { AlmacenamientoService } from './almacenamiento.service';
import { NetworkService } from './network.service';
import { SincronizacionService } from './sincronizacion.service';

const CLAVE = 'favoritos';

@Injectable({
  providedIn: 'root',
})
export class FavoritosService {
  private almacenamiento = inject(AlmacenamientoService);
  private sincronizacion = inject(SincronizacionService);
  private red = inject(NetworkService);

  private ids = signal<ReadonlySet<number>>(new Set(FAVORITOS_INICIALES));

  // En el mismo orden del catálogo, así "Deshacer" devuelve el parqueo a su lugar
  readonly lista = computed(() => PARQUEOS.filter((p) => this.ids().has(p.id)));

  readonly cargado = this.cargar();

  esFavorito(id: number): boolean {
    return this.ids().has(id);
  }

  // Devuelve si el cambio se hizo sin conexión, para que la pantalla avise al usuario
  async cambiar(id: number, favorito: boolean): Promise<{ sinConexion: boolean }> {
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

    // Todo cambio pasa por la cola, haya o no internet, para que se envíe siempre igual.
    // Con internet se envía enseguida y sin avisar; sin internet espera a que vuelva la conexión.
    await this.sincronizacion.agregar('favoritos', id, favorito);
    const sinConexion = !this.red.conectado();
    if (!sinConexion) {
      void this.sincronizacion.sincronizar();
    }

    return { sinConexion };
  }

  private async cargar(): Promise<void> {
    const guardados = await this.almacenamiento.obtener<number[]>(CLAVE);
    if (guardados) {
      this.ids.set(new Set(guardados));
    }
  }
}
