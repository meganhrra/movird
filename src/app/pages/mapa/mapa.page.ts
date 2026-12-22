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
import { Gesture, GestureController, MenuController, NavController } from '@ionic/angular/lazy';
import * as L from 'leaflet';
import { addIcons } from 'ionicons';
import { closeOutline, locationSharp, navigateOutline, optionsOutline } from 'ionicons/icons';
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
import { esProblemaUbicacion } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { UbicacionService, sinAccesoAUbicacion } from '../../services/ubicacion.service';

import { MovimientoService } from '../../services/movimiento.service';
import { TuUbicacionEnMapa, crearMapa, aLatLng, iconoParqueo } from '../../shared/mapa-osm';

// Alto que ocupan el encabezado (64) y el buscador (8 + 52 + 12) encima del mapa, sin muesca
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
// La velocidad se actualiza mientras se ve el mapa, al ritmo de la navegación.
const CADA_VELOCIDAD_MS = 2_000;

@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.page.html',
  styleUrls: ['./mapa.page.scss'],
  standalone: false,
})
export class MapaPage implements OnInit, OnDestroy {
  @ViewChild('visor', { static: true }) visor!: ElementRef<HTMLElement>;
  @ViewChild('panel', { static: true }) panel!: ElementRef<HTMLElement>;
  @ViewChild('buscador', { read: ElementRef }) private buscador?: ElementRef<HTMLElement>;

  busqueda = signal('');
  protected sugerenciasAbiertas = signal(false);
  filtros = signal<Filtros>(SIN_FILTROS);
  filtrosAbiertos = signal(false);
  seleccionado = signal<Parqueo | null>(null);

  // Panel de abajo: se baja y se sube
  panelBajado = signal(true);
  arrastrePanel = signal<string | null>(null);

  private reloj = inject(RelojService);
  private ubicacion = inject(UbicacionService);
  private gestureCtrl = inject(GestureController);
  private menuCtrl = inject(MenuController);
  private navCtrl = inject(NavController);

  private movimiento = inject(MovimientoService);
  protected visible = signal(false);
  protected avisoResaltado = signal(false);
  protected avisoCerrado = signal(false);
  // Sin señal el mapa sigue sirviendo: el aviso se quita al buscar o elegir, para no tapar pines
  protected avisoOculto = computed(
    () =>
      !this.ubicacionDesactivada() &&
      (this.avisoCerrado() || !this.panelBajado() || !!this.busqueda().trim()),
  );
  private temporizadorAviso?: ReturnType<typeof setTimeout>;
  protected ubicacionDesactivada = computed(() => sinAccesoAUbicacion(this.ubicacion.estado()));

  private detenerRastreo?: () => void;
  private tuUbicacion?: TuUbicacionEnMapa;
  private gestoPanel?: Gesture;
  private observador?: ResizeObserver;
  private mapa = signal<L.Map | null>(null);
  private marcadores = new Map<number, L.Marker>();
  private elegidoEnMapa: number | undefined;
  private parqueoSolicitado: Parqueo | undefined;
  // Al buscar o elegir un resultado, conserva ese encuadre aunque el teclado cambie de tamaño.
  private encuadre: 'ubicacion' | 'resultados' | 'parqueo' | 'manual' = 'ubicacion';

  // Alto del panel cuando está arriba; el mapa deja ese espacio libre abajo
  private altoPanel = signal(0);
  protected altoPanelVisible = computed(() =>
    this.ubicacionDesactivada()
      ? Math.max(PANEL_ASOMADO, this.altoPanel())
      : this.panelBajado()
        ? PANEL_ASOMADO
        : this.altoPanel(),
  );

  hayFiltros = computed(() => hayFiltros(this.filtros()));

  // En el mapa van todos los que coinciden con la búsqueda y los filtros
  visibles = computed(() =>
    this.ubicacionDesactivada()
      ? []
      : PARQUEOS.filter(
          (p) =>
            coincideBusqueda(p, this.busqueda()) &&
            cumpleFiltros(p, this.filtros(), this.reloj.ahora()),
        ),
  );

  // Sin búsqueda ni filtros, los 3 más cercanos; con alguno, todos los que coincidan
  cercanos = computed(() => {
    const texto = this.busqueda();
    const lista = ordenarPorDistancia(this.visibles(), this.ubicacion.posicion()?.coordenadas);
    return texto.trim() || this.hayFiltros() ? lista : lista.slice(0, 3);
  });

  constructor() {
    addIcons({ closeOutline, locationSharp, navigateOutline, optionsOutline });

    // "Ver en el mapa" desde la pulsación larga llega con ?id=
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.parqueoSolicitado = PARQUEOS.find((p) => p.id === Number(params.get('id')));
        if (this.parqueoSolicitado) this.elegir(this.parqueoSolicitado);
      });

    effect(() => this.dibujarMarcadores());

    effect(() => {
      const bloqueada = this.ubicacionDesactivada();
      if (bloqueada) {
        untracked(() => {
          this.mapa()?.stop();
          this.cerrarSugerencias();
          this.filtrosAbiertos.set(false);
          this.seleccionado.set(null);
          this.panelBajado.set(true);
          this.arrastrePanel.set(null);
          this.encuadre = 'ubicacion';
        });
      }
    });

    effect(() => {
      if (!this.visible()) return;
      if (this.ubicacionDesactivada()) untracked(() => void this.movimiento.detener());
      else untracked(() => this.movimiento.reanudar());
    });

    // Cerrarlo vale para ese problema; si después hay otro, se avisa
    effect(() => {
      if (!['sin-senal', 'error'].includes(this.ubicacion.estado())) this.avisoCerrado.set(false);
    });

    // Mientras no se toque el mapa, sigue a la persona
    effect(() => {
      const posicion = this.ubicacionDesactivada() ? null : this.ubicacion.posicion();
      if (!this.mapa()) {
        return;
      }
      this.tuUbicacion?.mostrar(posicion, this.ubicacion.estado() === 'en-vivo');
      if (posicion && this.encuadre === 'ubicacion') {
        untracked(() => this.recentrarMapa());
      }
    });
  }

  ngOnInit() {
    const mapa = crearMapa(this.visor.nativeElement);
    // Abajo a la izquierda, porque a la derecha está el botón de centrar
    mapa.attributionControl.setPosition('bottomleft');
    this.tuUbicacion = new TuUbicacionEnMapa(
      mapa,
      () => ({
        autoPanPaddingTopLeft: [12, this.altoControles() + 8],
        autoPanPaddingBottomRight: [12, this.altoPanelVisible() + 20],
      }),
      () => this.irATuUbicacion(),
    );
    this.mapa.set(mapa);
    // Tocar el mapa fuera de un pin suelta el parqueo elegido
    mapa.on('click', () => this.quitarSeleccion());
    // Con los eventos del mapa no se distingue un acercamiento de la persona de uno del código
    L.DomEvent.on(mapa.getContainer(), 'pointerdown wheel keydown', () => {
      this.encuadre = 'manual';
      this.cerrarSugerencias();
    });
    this.actualizarEncuadre();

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
    this.visible.set(true);
    // Al volver de Detalles o Cómo llegar sigue elegido el mismo parqueo
    if (!this.seleccionado()) {
      if (this.parqueoSolicitado) {
        this.elegir(this.parqueoSolicitado);
      } else {
        this.panelBajado.set(true);
        this.encuadre = this.busqueda().trim() ? 'resultados' : 'ubicacion';
        this.actualizarEncuadre();
      }
    }
    this.menuCtrl.swipeGesture(false);
    this.detenerRastreo = this.ubicacion.seguir(CADA_VELOCIDAD_MS);
  }

  // Leaflet mide el mapa al crearlo, pero la animación de Ionic al entrar cambia el tamaño
  ionViewDidEnter() {
    this.mapa()?.invalidateSize();
  }

  ionViewWillLeave() {
    this.visible.set(false);
    this.cerrarSugerencias();
    this.menuCtrl.swipeGesture(true);
    this.detenerRastreo?.();
    void this.movimiento.detener();
  }

  ngOnDestroy() {
    clearTimeout(this.temporizadorAviso);
    if (this.visible()) {
      this.detenerRastreo?.();
      void this.movimiento.detener();
    }
    this.gestoPanel?.destroy();
    this.observador?.disconnect();
    this.mapa()?.remove();
  }

  // Al tocar un marcador o una fila de la lista
  elegir(parqueo: Parqueo) {
    if (this.ubicacionDesactivada()) return;
    this.cerrarSugerencias();
    this.seleccionado.set(parqueo);
    this.encuadre = 'parqueo';
    this.cambiarPanel(false);
  }

  // El mapa se queda donde está, para seguir mirando la zona
  protected quitarSeleccion() {
    if (!this.seleccionado()) return;
    this.parqueoSolicitado = undefined;
    this.seleccionado.set(null);
    this.encuadre = 'manual';
    this.panelBajado.set(true);
  }

  buscar(texto: string) {
    if (this.ubicacionDesactivada()) return;
    this.busqueda.set(texto);
    this.seleccionado.set(null);
    const buscando = Boolean(texto.trim());
    this.sugerenciasAbiertas.set(buscando);
    // Deja espacio para el teclado y evita que una lectura GPS aparte los resultados del mapa.
    this.encuadre = buscando ? 'resultados' : 'ubicacion';
    this.panelBajado.set(true);
    this.actualizarEncuadre();
  }

  protected enfocarBuscador() {
    if (!this.ubicacionDesactivada() && this.busqueda().trim()) {
      this.sugerenciasAbiertas.set(true);
      this.panelBajado.set(true);
    }
  }

  protected confirmarBusqueda(evento: Event) {
    evento.preventDefault();
    if (this.ubicacionDesactivada()) return;
    const resultados = this.cercanos();
    if (resultados.length === 1) {
      this.elegir(resultados[0]);
      return;
    }
    this.cerrarSugerencias();
    this.encuadre = this.busqueda().trim() ? 'resultados' : 'ubicacion';
    this.cambiarPanel(false);
  }

  private cerrarSugerencias() {
    if (!this.sugerenciasAbiertas()) return;
    this.sugerenciasAbiertas.set(false);
    this.buscador?.nativeElement.querySelector('input')?.blur();
  }

  private encuadrarResultados() {
    const resultados =
      this.encuadre === 'parqueo'
        ? this.visibles().filter((parqueo) => parqueo.id === this.seleccionado()?.id)
        : this.visibles();
    if (resultados.length === 0) return;
    this.mapa()?.fitBounds(L.latLngBounds(resultados.map((p) => aLatLng(p.coordenadas))), {
      ...this.espacioLibre(),
      maxZoom: ZOOM_ENCUADRE,
      animate: false,
    });
  }

  abrirFiltros() {
    if (this.ubicacionDesactivada()) return;
    this.cerrarSugerencias();
    this.filtrosAbiertos.set(true);
  }

  cambiarFiltros(cambio: Partial<Filtros>) {
    this.filtros.update((f) => ({ ...f, ...cambio }));
    this.ajustarSeleccion();
    if (this.busqueda().trim()) {
      this.encuadre = 'resultados';
      this.encuadrarResultados();
    }
  }

  limpiarFiltros() {
    this.filtros.set(SIN_FILTROS);
    this.ajustarSeleccion();
    if (this.busqueda().trim()) {
      this.encuadre = 'resultados';
      this.encuadrarResultados();
    }
  }

  cambiarPanel(bajado: boolean) {
    if (this.ubicacionDesactivada()) return;
    this.panelBajado.set(bajado);
    this.actualizarEncuadre();
  }

  private actualizarEncuadre() {
    if (this.encuadre === 'ubicacion') {
      this.recentrarMapa();
    } else if (this.encuadre !== 'manual') {
      this.encuadrarResultados();
    }
  }

  // Las dos ventanitas no caben a la vez
  protected cerrarPuntoAzul() {
    this.mapa()?.closePopup();
  }

  protected irATuUbicacion() {
    void this.navCtrl.navigateRoot('/tu-ubicacion');
  }

  protected centrarSolicitado() {
    // Sin ubicación no hay dónde centrar: vuelve a mostrar el aviso, aunque se haya cerrado
    if (esProblemaUbicacion(this.ubicacion.estado())) {
      clearTimeout(this.temporizadorAviso);
      this.avisoCerrado.set(false);
      this.avisoResaltado.set(true);
      this.temporizadorAviso = setTimeout(() => this.avisoResaltado.set(false), 650);
      if (this.ubicacionDesactivada()) return;
      this.panelBajado.set(true);
    }
    this.recentrarMapa({ animar: true });
  }

  // Centra en tu ubicación si ya se conoce; si no, encuadra los parqueos que se ven. Siempre
  // entre el buscador y el panel de abajo. Solo se anima con el botón: si Leaflet está animando
  // un acercamiento, ignora el encuadre siguiente, y al abrir el Mapa llegan varios seguidos
  recentrarMapa({ animar = false } = {}) {
    const posicion = this.ubicacionDesactivada() ? null : this.ubicacion.posicion();
    const lista = this.visibles().length ? this.visibles() : PARQUEOS;
    const zona = posicion
      ? L.latLng(aLatLng(posicion.coordenadas)).toBounds(
          Math.max(ALREDEDOR_M, posicion.precision * 2),
        )
      : L.latLngBounds(lista.map((p) => aLatLng(p.coordenadas)));
    this.encuadre = 'ubicacion';
    this.mapa()?.fitBounds(zona, {
      ...this.espacioLibre(),
      maxZoom: ZOOM_ENCUADRE,
      animate: animar && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  }

  // Si el parqueo elegido queda fuera de los resultados, vuelve a recoger el panel.
  private ajustarSeleccion() {
    const elegido = this.seleccionado();
    if (elegido && !this.visibles().some((p) => p.id === elegido.id)) {
      this.seleccionado.set(null);
      this.panelBajado.set(true);
      if (this.encuadre === 'parqueo') this.encuadre = 'resultados';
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
    this.actualizarEncuadre();
  }

  // Con muesca el buscador queda más abajo
  private altoControles(): number {
    const buscador = this.buscador?.nativeElement.getBoundingClientRect().bottom ?? 0;
    const mapa = this.visor.nativeElement.getBoundingClientRect().top;
    return Math.max(ALTO_CONTROLES, buscador - mapa + 12);
  }

  // Lo que tapan el buscador y el panel, para que nada quede debajo de ellos
  private espacioLibre(): L.FitBoundsOptions {
    return {
      paddingTopLeft: [MARGEN_LADO, this.altoControles() + MARGEN_ARRIBA],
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
    const elegido = this.seleccionado()?.id;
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
    if (this.ubicacionDesactivada()) return false;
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
