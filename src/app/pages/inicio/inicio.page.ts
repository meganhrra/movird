import { Component, computed, inject, signal } from '@angular/core';
import { RefresherCustomEvent } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  chevronDownCircle,
  homeOutline,
  locateOutline,
  timeOutline,
} from 'ionicons/icons';
import { PARQUEOS, coincideBusqueda, ordenarPorDistancia } from '../../data/parqueos';
import { PermisosInicialesService } from '../../services/permisos-iniciales.service';
import { UbicacionService, sinAccesoAUbicacion } from '../../services/ubicacion.service';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: false,
})
export class InicioPage {
  // Cada acceso abre Resultados con su filtro
  readonly categorias = [
    { id: 'publicos', icono: 'home-outline', texto: 'Públicos' },
    { id: 'privados', icono: 'car-sport-outline', texto: 'Privados' },
    { id: 'abiertos', icono: 'time-outline', texto: 'Abiertos ahora' },
  ];

  busqueda = signal('');

  private permisos = inject(PermisosInicialesService);
  protected ubicacion = inject(UbicacionService);
  protected ubicacionDesactivada = computed(() => sinAccesoAUbicacion(this.ubicacion.estado()));
  protected buscandoOpciones = computed(
    () => this.ubicacion.estado() === 'buscando' && !this.ubicacion.posicion(),
  );
  protected mostrarOpciones = computed(
    () => !this.ubicacionDesactivada() && !this.buscandoOpciones(),
  );

  // Sin búsqueda se muestran los 3 más cercanos; con búsqueda, todos los que coincidan
  opciones = computed(() => {
    if (this.ubicacionDesactivada()) return [];
    const texto = this.busqueda();
    const ordenados = ordenarPorDistancia(PARQUEOS, this.ubicacion.posicion()?.coordenadas);
    return texto.trim()
      ? ordenados.filter((p) => coincideBusqueda(p, texto))
      : ordenados.slice(0, 3);
  });

  constructor() {
    addIcons({
      carSportOutline,
      chevronDownCircle,
      homeOutline,
      locateOutline,
      timeOutline,
    });
  }

  // Lee la ubicación solo si ya hay permiso: aquí no sale la ventana de Android
  ionViewWillEnter() {
    if (!this.permisos.pendiente() && !this.permisos.solicitando()) {
      void this.ubicacion.revisar();
    }
  }

  ionViewDidEnter() {
    void this.permisos.solicitar();
  }

  async actualizarOpciones(event: RefresherCustomEvent) {
    await this.ubicacion.revisar();
    event.target.complete();
  }
}
