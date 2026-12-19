import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ScrollCustomEvent, SegmentValue } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  carOutline,
  listOutline,
  mapOutline,
  navigateOutline,
  optionsOutline,
} from 'ionicons/icons';
import {
  Filtros,
  PARQUEOS,
  SIN_FILTROS,
  coincideBusqueda,
  combinarFiltros,
  cumpleFiltros,
  hayFiltros,
  ordenarPorDistancia,
} from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';
import { UbicacionService } from '../../services/ubicacion.service';

type Atajo = 'todos' | 'publicos' | 'privados' | 'abiertos';
type Vista = 'lista' | 'mapa';

// Cada atajo de Inicio abre Resultados con una parte de los filtros ya puesta
const ATAJOS: Record<Atajo, { titulo: string; filtros: Filtros }> = {
  todos: { titulo: 'Cerca de ti', filtros: SIN_FILTROS },
  publicos: { titulo: 'Públicos', filtros: { ...SIN_FILTROS, tipo: 'Público' } },
  privados: { titulo: 'Privados', filtros: { ...SIN_FILTROS, tipo: 'Privado' } },
  abiertos: { titulo: 'Abiertos ahora', filtros: { ...SIN_FILTROS, soloAbiertos: true } },
};

// Object.hasOwn y no "in": "in" también encuentra lo heredado, como ?filtro=toString
function esAtajo(valor: string | undefined): valor is Atajo {
  return valor !== undefined && Object.hasOwn(ATAJOS, valor);
}

@Component({
  selector: 'app-resultados',
  templateUrl: './resultados.page.html',
  styleUrls: ['./resultados.page.scss'],
  standalone: false,
})
export class ResultadosPage {
  // Llega en la ruta: /resultados?filtro=publicos (desde los atajos de Inicio)
  readonly filtro = input<string>();

  private reloj = inject(RelojService);
  private router = inject(Router);
  protected ubicacion = inject(UbicacionService);

  readonly vista = signal<Vista>('lista');
  readonly filtrosAbiertos = signal(false);
  readonly bajado = signal(false);
  // Se vacían solos cuando cambia el atajo, pero se conservan al volver de Detalles
  readonly busqueda = linkedSignal({ source: this.filtro, computation: () => '' });
  readonly elegidos = linkedSignal<string | undefined, Filtros>({
    source: this.filtro,
    computation: () => SIN_FILTROS,
  });

  readonly atajo = computed(() => {
    const filtro = this.filtro();
    return ATAJOS[esAtajo(filtro) ? filtro : 'todos'];
  });

  readonly mostrarTipo = computed(() => this.atajo().filtros.tipo === 'todos');
  readonly mostrarAbiertos = computed(() => !this.atajo().filtros.soloAbiertos);
  readonly hayFiltros = computed(() => hayFiltros(this.elegidos()));

  readonly resultados = computed(() => {
    const filtros = combinarFiltros(this.atajo().filtros, this.elegidos());
    const texto = this.busqueda();
    const ahora = this.reloj.ahora();
    return ordenarPorDistancia(
      PARQUEOS.filter((p) => coincideBusqueda(p, texto) && cumpleFiltros(p, filtros, ahora)),
      this.ubicacion.posicion()?.coordenadas,
    );
  });

  constructor() {
    addIcons({ carOutline, listOutline, mapOutline, navigateOutline, optionsOutline });
  }

  // Lee la ubicación solo si ya hay permiso: aquí no sale la ventana de Android
  ionViewWillEnter() {
    void this.ubicacion.revisar();
  }

  alDeslizar(evento: ScrollCustomEvent) {
    this.bajado.set(evento.detail.scrollTop > 0);
  }

  elegirVista(valor?: SegmentValue) {
    if (valor === 'lista' || valor === 'mapa') {
      this.vista.set(valor);
      // Al cambiar de vista la lista vuelve arriba
      this.bajado.set(false);
    }
  }

  cambiarFiltros(cambio: Partial<Filtros>) {
    this.elegidos.update((f) => ({ ...f, ...cambio }));
  }

  limpiarFiltros() {
    this.elegidos.set(SIN_FILTROS);
  }

  verTodos() {
    this.busqueda.set('');
    this.elegidos.set(SIN_FILTROS);
    void this.router.navigate(['/resultados'], { replaceUrl: true });
  }
}
