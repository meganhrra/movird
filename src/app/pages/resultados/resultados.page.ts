import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ScrollCustomEvent, SegmentValue } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  carOutline,
  closeOutline,
  listOutline,
  mapOutline,
  navigateOutline,
  optionsOutline,
} from 'ionicons/icons';
import {
  Filtros,
  PARQUEOS,
  Parqueo,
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

// Lo que tapa del mapa el encabezado con el buscador, hasta que se mide (la muesca lo agranda)
const ENCABEZADO_PX = 184;
// Lo que tapa abajo «Selecciona un parqueo en el mapa»
const PISTA_PX = 64;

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

  // En el mapa no hay ninguno elegido hasta que la persona toca un pin o una sugerencia
  private idElegido = linkedSignal<string | undefined, number | null>({
    source: this.filtro,
    computation: () => null,
  });
  readonly enTarjeta = computed(() => this.resultados().find((p) => p.id === this.idElegido()));
  readonly sugerenciasAbiertas = signal(false);
  // La pastilla o, con un parqueo elegido, la hoja
  private abajo = viewChild<ElementRef<HTMLElement>>('abajo');
  private encabezado = viewChild.required('encabezado', { read: ElementRef<HTMLElement> });
  private tapaArriba = signal(ENCABEZADO_PX);
  protected tapaAbajo = signal(PISTA_PX);
  protected readonly tapadoEnMapa = computed(() => ({
    arriba: this.tapaArriba(),
    abajo: this.tapaAbajo(),
  }));

  constructor() {
    addIcons({
      carOutline,
      closeOutline,
      listOutline,
      mapOutline,
      navigateOutline,
      optionsOutline,
    });

    // Los pines tienen que quedar entre el encabezado y lo de abajo, midan lo que midan
    effect((limpiar) => {
      const encabezado = this.encabezado().nativeElement;
      const observador = new ResizeObserver(() => this.tapaArriba.set(encabezado.offsetHeight));
      observador.observe(encabezado);
      limpiar(() => observador.disconnect());
    });

    effect((limpiar) => {
      const abajo = this.abajo()?.nativeElement;
      if (!abajo) return;
      const observador = new ResizeObserver(() => {
        const contenido = abajo.parentElement!.getBoundingClientRect();
        this.tapaAbajo.set(contenido.bottom - abajo.getBoundingClientRect().top);
      });
      observador.observe(abajo);
      limpiar(() => observador.disconnect());
    });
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
      this.sugerenciasAbiertas.set(false);
      // Al cambiar de vista la lista vuelve arriba
      this.bajado.set(false);
    }
  }

  buscar(texto: string) {
    this.busqueda.set(texto);
    this.idElegido.set(null);
    this.sugerenciasAbiertas.set(this.vista() === 'mapa' && !!texto.trim());
  }

  protected abrirSugerencias() {
    this.sugerenciasAbiertas.set(this.vista() === 'mapa' && !!this.busqueda().trim());
  }

  protected confirmarBusqueda() {
    const [unico, ...otros] = this.resultados();
    if (this.sugerenciasAbiertas()) this.elegirEnMapa(unico && !otros.length ? unico : null);
  }

  elegirEnMapa(parqueo: Parqueo | null) {
    this.idElegido.set(parqueo?.id ?? null);
    this.sugerenciasAbiertas.set(false);
    // Esconde el teclado para que se vea el mapa
    (document.activeElement as HTMLElement | null)?.blur();
  }

  cambiarFiltros(cambio: Partial<Filtros>) {
    this.elegidos.update((f) => ({ ...f, ...cambio }));
    // Si el filtro esconde el elegido, no vuelve solo al quitarlo
    if (!this.enTarjeta()) this.idElegido.set(null);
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
