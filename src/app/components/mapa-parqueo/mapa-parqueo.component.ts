import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import * as L from 'leaflet';
import { Coordenadas, PARQUEOS, Parqueo } from '../../data/parqueos';
import type { Posicion } from '../../services/ubicacion.service';
import {
  CaminoEnMapa,
  TuUbicacionEnMapa,
  aLatLng,
  crearMapa,
  iconoParqueo,
} from '../../shared/mapa-osm';

// Un solo parqueo se ve de cerca, como en la calle
const ZOOM_PARQUEO = 16;
// Al mostrar varios puntos se deja espacio para lo que sobresale: arriba, el pin (y la etiqueta,
// si la hay); a los lados, media etiqueta; abajo, la atribución
const MARGEN_PIN = 36;
const MARGEN_ETIQUETA = 64;
const MARGEN_LADO = 16;
const MEDIA_ETIQUETA = 72;
const MARGEN_ABAJO = 24;

// Mapa pequeño de un parqueo (Detalles, Resultados, Cómo llegar). Sin parqueo muestra todos
// (Inicio). Con tu posición, dibuja el camino por calles si lo hay o, si no, una línea recta
// desde ti hasta el parqueo
@Component({
  selector: 'app-mapa-parqueo',
  standalone: true,
  template: '',
  styleUrls: ['./mapa-parqueo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapaParqueoComponent {
  readonly parqueo = input<Parqueo>();
  readonly mostrarParqueos = input(true);
  readonly tu = input<Posicion | null>(null);
  readonly camino = input<Coordenadas[] | null>(null);
  // Altura, como fracción del alto del cuadro, donde se quiere el centro de lo que se muestra
  readonly ancla = input(0.5);
  // Si se puede mover y acercar con los dedos. Quieto, no pelea con el scroll de la pantalla
  readonly movible = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mapa = signal<L.Map | null>(null);
  private readonly marcadores = L.layerGroup();
  private tuUbicacion?: TuUbicacionEnMapa;
  private caminoEnMapa?: CaminoEnMapa;
  // Si la persona movió el mapa, ya no se vuelve a encuadrar solo
  private movido = false;

  constructor() {
    // Después de dibujarse, para que Leaflet encuentre el cuadro con su tamaño y posición
    afterNextRender(() => {
      const mapa = crearMapa(this.host, { quieto: !this.movible() });
      this.marcadores.addTo(mapa);
      this.tuUbicacion = new TuUbicacionEnMapa(mapa);
      this.caminoEnMapa = new CaminoEnMapa(mapa);
      L.DomEvent.on(mapa.getContainer(), 'pointerdown wheel keydown', () => {
        this.movido = this.movible();
      });
      this.mapa.set(mapa);
    });

    effect(() => this.dibujarParqueos());
    effect(() => this.dibujarTuUbicacion());

    const observador = new ResizeObserver(() => {
      this.mapa()?.invalidateSize();
      this.encuadrar();
    });
    observador.observe(this.host);
    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      this.mapa()?.remove();
    });
  }

  private dibujarParqueos() {
    const parqueo = this.parqueo();
    if (!this.mapa()) {
      return;
    }

    this.marcadores.clearLayers();
    const parqueos = this.mostrarParqueos() ? (parqueo ? [parqueo] : PARQUEOS) : [];
    for (const p of parqueos) {
      L.marker(aLatLng(p.coordenadas), {
        icon: iconoParqueo(p.nombre, { etiqueta: !!parqueo, elegido: !!parqueo }),
        interactive: false,
        keyboard: false,
      }).addTo(this.marcadores);
    }
    // Encuadrar lee tu ubicación; si este efecto dependiera de ella, reharía los marcadores
    untracked(() => this.encuadrar());
  }

  private dibujarTuUbicacion() {
    const mapa = this.mapa();
    const parqueo = this.parqueo();
    const tu = this.tu();
    if (!mapa) {
      return;
    }

    this.tuUbicacion?.mostrar(tu);
    this.caminoEnMapa?.mostrar(
      parqueo && tu ? this.camino() : null,
      parqueo && tu ? [tu.coordenadas, parqueo.coordenadas] : null,
    );
    this.encuadrar();
  }

  private encuadrar() {
    const mapa = this.mapa();
    if (!mapa || this.movido) {
      return;
    }
    const parqueo = this.parqueo();
    const tu = this.tu();
    // Cuánto más abajo (o arriba) del centro va lo que se muestra, en píxeles
    const corrimiento = (this.ancla() - 0.5) * this.host.clientHeight;

    if (parqueo && !tu) {
      const punto = mapa.project(aLatLng(parqueo.coordenadas), ZOOM_PARQUEO);
      const centro = mapa.unproject(punto.subtract([0, corrimiento]), ZOOM_PARQUEO);
      mapa.setView(centro, ZOOM_PARQUEO, { animate: false });
      return;
    }

    const puntos =
      parqueo && tu
        ? [parqueo.coordenadas, tu.coordenadas, ...(this.camino() ?? [])]
        : PARQUEOS.map((p) => p.coordenadas);
    const lado = parqueo ? MEDIA_ETIQUETA : MARGEN_LADO;
    const arriba = parqueo ? MARGEN_ETIQUETA : MARGEN_PIN;
    mapa.fitBounds(L.latLngBounds(puntos.map(aLatLng)), {
      paddingTopLeft: [lado, arriba + Math.max(0, 2 * corrimiento)],
      paddingBottomRight: [lado, MARGEN_ABAJO + Math.max(0, -2 * corrimiento)],
      maxZoom: ZOOM_PARQUEO + 1,
      animate: false,
    });
  }
}
