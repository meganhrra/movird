import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Gesture, GestureController, MenuController } from '@ionic/angular/lazy';
import * as L from 'leaflet';
import { addIcons } from 'ionicons';
import { locationSharp, navigateOutline, optionsOutline } from 'ionicons/icons';
import {
  Filtros,
  Parqueo,
  PARQUEOS,
  SIN_FILTROS,
  coincideBusqueda,
  cumpleFiltros,
  hayFiltros,
  ordenarPorDistancia,
} from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';
import { UbicacionService } from '../../services/ubicacion.service';

import { MovimientoService } from '../../services/movimiento.service';
import { TuUbicacionEnMapa, crearMapa, aLatLng, iconoParqueo } from '../../shared/mapa-osm';


// Alto que ocupan el encabezado (64) y el buscador (8 + 52 + 12) encima del mapa
const ALTO_CONTROLES = 136;
// Parte del panel que se sigue viendo cuando está bajado
const PANEL_ASOMADO = 92; // igual que en .panel-inferior.bajado
// Espacio que se deja al encuadrar: a los lados, media etiqueta; arriba, el pin con su etiqueta;
// abajo, la atribución
const MARGEN_LADO = 72;
const MARGEN_ARRIBA = 72;
const MARGEN_ABAJO = 36;
// Más cerca que esto, un solo parqueo llenaría la pantalla
const ZOOM_ENCUADRE = 17;
// Al centrar en ti se ven al menos 300 m alrededor, aunque la precisión sea mejor
const ALREDEDOR_M = 300;

@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.page.html',
  styleUrls: ['./mapa.page.scss'],
  standalone: false,
})
export class MapaPage implements OnInit, OnDestroy {
  @ViewChild('visor', { static: true }) visor!: ElementRef<HTMLElement>;
  @ViewChild('panel', { static: true }) panel!: ElementRef<HTMLElement>;

  busqueda = signal('');
  filtros = signal<Filtros>(SIN_FILTROS);
  filtrosAbiertos = signal(false);
  seleccionado = signal<Parqueo>(PARQUEOS[0]);

  // Panel de abajo: se baja y se sube
  panelBajado = signal(false);
  arrastrePanel = signal<string | null>(null);

  private reloj = inject(RelojService);
  private ubicacion = inject(UbicacionService);
  private gestureCtrl = inject(GestureController);
  private menuCtrl = inject(MenuController);

   private movimiento = inject(MovimientoService);

  private detenerRastreo?: () => void;
  private tuUbicacion?: TuUbicacionEnMapa;
  private gestoPanel?: Gesture;
  private observador?: ResizeObserver;
  private mapa = signal<L.Map | null>(null);
  private marcadores = new Map<number, L.Marker>();
  private elegidoEnMapa?: number;
  // Si la persona tocó el mapa, ya no se vuelve a encuadrar solo
  private movido = false;

  // Alto del panel cuando está arriba; el mapa deja ese espacio libre abajo
  private altoPanel = signal(0);
  protected altoPanelVisible = computed(() =>
    this.panelBajado() ? PANEL_ASOMADO : this.altoPanel(),
  );

  hayFiltros = computed(() => hayFiltros(this.filtros()));

  // En el mapa van todos los que coinciden con la búsqueda y los filtros
  visibles = computed(() =>
    PARQUEOS.filter(
      (p) =>
        coincideBusqueda(p, this.busqueda()) &&
        cumpleFiltros(p, this.filtros(), this.reloj.ahora()),
    ),
  );

  // Sin búsqueda ni filtros, los 3 más cercanos; con alguno, todos los que coincidan
  cercanos = computed(() => {
    const texto = this.busqueda();
    const lista = ordenarPorDistancia(
      this.visibles(),
      this.ubicacion.posicion()?.coordenadas,
    ).filter(
      (p) => coincideBusqueda(p, texto) && cumpleFiltros(p, this.filtros(), this.reloj.ahora()),
    );
    return texto.trim() || this.hayFiltros() ? lista : lista.slice(0, 3);
  });

  constructor() {
    addIcons({ locationSharp, navigateOutline, optionsOutline });

    // "Ver en el mapa" desde la pulsación larga llega con ?id=
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const parqueo = PARQUEOS.find((p) => p.id === Number(params.get('id')));
        if (parqueo) {
          this.seleccionado.set(parqueo);
        }
      });

    effect(() => this.dibujarMarcadores());

    // Al detectar una sacudida, se vuelve a centrar el mapa.
    effect(() => {
      if (this.movimiento.sacudida()) {
        this.recentrarMapa({ animar: true });
      }
    });

    // Mientras no se toque el mapa, sigue a la persona
    effect(() => {
      const posicion = this.ubicacion.posicion();
      if (!this.mapa()) {
        return;
      }
      this.tuUbicacion?.mostrar(posicion);
      if (posicion && !this.movido) {
        untracked(() => this.recentrarMapa());
      }
    });
  }

  ngOnInit() {
    const mapa = crearMapa(this.visor.nativeElement);
    // Abajo a la izquierda, porque a la derecha está el botón de centrar
    mapa.attributionControl.setPosition('bottomleft');
    this.tuUbicacion = new TuUbicacionEnMapa(mapa);
    this.mapa.set(mapa);
    // Con los eventos del mapa no se distingue un acercamiento de la persona de uno del código
    L.DomEvent.on(mapa.getContainer(), 'pointerdown wheel keydown', () => {
      this.movido = true;
    });
    this.recentrarMapa();

    // Si cambia el tamaño de la pantalla o del panel, Leaflet tiene que volver a medir el mapa
    this.observador = new ResizeObserver(() => this.medirMapa());
    this.observador.observe(this.visor.nativeElement);
    this.observador.observe(this.panel.nativeElement);

    // El panel usa GestureController y no un ion-modal tipo sheet porque el modal se abre
    // por encima de toda la app, también del menú lateral
    this.gestoPanel = this.gestureCtrl.create({
      el: this.panel.nativeElement,
      gestureName: 'panel-mapa',
      direction: 'y',
      threshold: 10,
      canStart: (detail) => this.puedeArrastrarPanel(detail.event.target),
      onMove: (detail) => {
        this.arrastrePanel.set(`translateY(${this.posicionPanel(detail.deltaY)}px)`);
      },
      onEnd: (detail) => {
        // Se baja si el dedo va rápido hacia abajo o si pasó de la mitad del recorrido
        const pasoMitad = this.posicionPanel(detail.deltaY) > this.recorridoPanel() / 2;
        this.cambiarPanel(detail.velocityY > 0.3 || (pasoMitad && detail.velocityY > -0.3));
        this.arrastrePanel.set(null);
      },
    });
    this.gestoPanel.enable();
  }

  // Deslizar desde el borde abre el menú; aquí ese gesto es para mover el mapa. El permiso de
  // ubicación se pide aquí, al abrir el Mapa, y no al abrir la app
  ionViewWillEnter() {
    this.menuCtrl.swipeGesture(false);
    this.detenerRastreo = this.ubicacion.seguir();
    void this.movimiento.iniciar();
  }

  // Leaflet mide el mapa al crearlo, pero la animación de Ionic al entrar cambia el tamaño
  ionViewDidEnter() {
    this.mapa()?.invalidateSize();
  }

  ionViewWillLeave() {
    this.menuCtrl.swipeGesture(true);
    this.detenerRastreo?.();
    void this.movimiento.detener();
  }

  ngOnDestroy() {
    this.gestoPanel?.destroy();
    this.observador?.disconnect();
    this.mapa()?.remove();
  }

  // Al tocar un marcador o una fila de la lista
  elegir(parqueo: Parqueo) {
    this.seleccionado.set(parqueo);
    this.cambiarPanel(false);
    this.movido = true;
    this.mapa()?.panInside(aLatLng(parqueo.coordenadas), this.espacioLibre());
  }

  buscar(texto: string) {
    this.busqueda.set(texto);
    this.ajustarSeleccion();
  }

  abrirFiltros() {
    this.filtrosAbiertos.set(true);
  }

  cambiarFiltros(cambio: Partial<Filtros>) {
    this.filtros.update((f) => ({ ...f, ...cambio }));
    this.ajustarSeleccion();
  }

  limpiarFiltros() {
    this.filtros.set(SIN_FILTROS);
  }

  cambiarPanel(bajado: boolean) {
    this.panelBajado.set(bajado);
    if (!this.movido) {
      this.recentrarMapa();
    }
  }

  // Centra en tu ubicación si ya se conoce; si no, encuadra los parqueos que se ven. Siempre
  // entre el buscador y el panel de abajo. Solo se anima con el botón: si Leaflet está animando
  // un acercamiento, ignora el encuadre siguiente, y al abrir el Mapa llegan varios seguidos
  recentrarMapa({ animar = false } = {}) {
    const posicion = this.ubicacion.posicion();
    const lista = this.visibles().length ? this.visibles() : PARQUEOS;
    const zona = posicion
      ? L.latLng(aLatLng(posicion.coordenadas)).toBounds(
          Math.max(ALREDEDOR_M, posicion.precision * 2),
        )
      : L.latLngBounds(lista.map((p) => aLatLng(p.coordenadas)));
    this.movido = false;
    this.mapa()?.fitBounds(zona, {
      ...this.espacioLibre(),
      maxZoom: ZOOM_ENCUADRE,
      animate: animar,
    });
  }

  // Si el parqueo de la tarjeta queda fuera de la lista, se muestra el primero que sí aparece
  private ajustarSeleccion() {
    const lista = this.cercanos();
    if (lista.length > 0 && !lista.some((p) => p.id === this.seleccionado().id)) {
      this.seleccionado.set(lista[0]);
    }
  }

  private medirMapa() {
    this.altoPanel.set(this.panel.nativeElement.offsetHeight);
    const mapa = this.mapa();
    if (!mapa || this.visor.nativeElement.clientHeight === 0) {
      return;
    }
    mapa.invalidateSize();
    // Al crearlo todavía no tenía tamaño, y el panel cambia de alto al cargar
    if (!this.movido) {
      this.recentrarMapa();
    }
  }

  // Lo que tapan el buscador y el panel, para que nada quede debajo de ellos
  private espacioLibre(): L.FitBoundsOptions {
    return {
      paddingTopLeft: [MARGEN_LADO, ALTO_CONTROLES + MARGEN_ARRIBA],
      paddingBottomRight: [MARGEN_LADO, this.altoPanelVisible() + MARGEN_ABAJO],
    };
  }

  // Un marcador por parqueo visible. El elegido es más grande y lleva su nombre
  private dibujarMarcadores() {
    const mapa = this.mapa();
    if (!mapa) {
      return;
    }
    const visibles = new Set(this.visibles().map((p) => p.id));
    const elegido = this.seleccionado().id;
    for (const parqueo of PARQUEOS) {
      const marcador = this.marcadorDe(parqueo);
      if (visibles.has(parqueo.id)) {
        marcador.addTo(mapa);
      } else {
        marcador.remove();
      }
      if (parqueo.id === elegido || parqueo.id === this.elegidoEnMapa) {
        const esElegido = parqueo.id === elegido;
        marcador
          .setIcon(iconoParqueo(parqueo.nombre, { etiqueta: esElegido, elegido: esElegido }))
          .setZIndexOffset(esElegido ? 500 : 0);
      }
    }
    this.elegidoEnMapa = elegido;
  }

  private marcadorDe(parqueo: Parqueo): L.Marker {
    let marcador = this.marcadores.get(parqueo.id);
    if (!marcador) {
      marcador = L.marker(aLatLng(parqueo.coordenadas), {
        icon: iconoParqueo(parqueo.nombre),
        title: parqueo.nombre,
      }).on('click', () => this.elegir(parqueo));
      this.marcadores.set(parqueo.id, marcador);
    }
    return marcador;
  }

  private puedeArrastrarPanel(destino: EventTarget | null): boolean {
    // Si la lista tiene scroll propio, arrastrar sobre ella la desplaza a ella
    const lista = (destino as HTMLElement | null)?.closest('.cercanos');
    return !lista || lista.scrollHeight <= lista.clientHeight;
  }

  private recorridoPanel(): number {
    return Math.max(0, this.altoPanel() - PANEL_ASOMADO);
  }

  // Cuánto baja el panel mientras se arrastra (0 = arriba, recorrido completo = bajado)
  private posicionPanel(deltaY: number): number {
    const inicio = this.panelBajado() ? this.recorridoPanel() : 0;
    return Math.min(this.recorridoPanel(), Math.max(0, inicio + deltaY));
  }
}
