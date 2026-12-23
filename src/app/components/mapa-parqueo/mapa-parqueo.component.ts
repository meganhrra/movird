import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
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
// En una pantalla muy baja, lo que tapan la barra y la tarjeta no puede dejar el mapa sin sitio
const LIBRE_MINIMO = 0.4;

// Mapa pequeño de un parqueo (Detalles, Cómo llegar). Sin parqueo muestra todos (Inicio). Con
// una lista muestra esos, se elige tocando un pin y «parqueo» es el elegido (Resultados). Con tu
// posición, dibuja el camino por calles si lo hay o, si no, una línea recta hasta el parqueo
@Component({
  selector: 'app-mapa-parqueo',
  standalone: true,
  template: '',
  styleUrls: ['./mapa-parqueo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapaParqueoComponent {
  readonly parqueo = input<Parqueo>();
  readonly parqueos = input<Parqueo[]>();
  // Sin parqueo cuando se toca el mapa fuera de los pines
  readonly elegir = output<Parqueo | null>();
  readonly mostrarParqueos = input(true);
  readonly tu = input<Posicion | null>(null);
  readonly camino = input<Coordenadas[] | null>(null);
  // Altura, como fracción del alto del cuadro, donde se quiere el centro de lo que se muestra
  readonly ancla = input(0.5);
  // Lo que la pantalla tapa arriba y abajo del mapa, en píxeles
  readonly tapado = input({ arriba: 0, abajo: 0 });
  // Si se puede mover y acercar con los dedos. Quieto, no pelea con el scroll de la pantalla
  readonly movible = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mapa = signal<L.Map | null>(null);
  private readonly marcadores = L.layerGroup();
  private tuUbicacion?: TuUbicacionEnMapa;
  private caminoEnMapa?: CaminoEnMapa;
  // Si la persona movió el mapa, ya no se vuelve a encuadrar solo
  private movido = false;
  private visto = '';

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
      mapa.on('click', () => this.elegir.emit(null));
      this.mapa.set(mapa);
    });

    effect(() => this.dibujarParqueos());
    effect(() => this.dibujarTuUbicacion());
    effect(() => {
      this.tapado();
      untracked(() => this.encuadrar());
    });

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
    const lista = this.parqueos();
    const parqueos = this.mostrarParqueos() ? (lista ?? (parqueo ? [parqueo] : PARQUEOS)) : [];
    for (const p of parqueos) {
      const elegido = p.id === parqueo?.id;
      L.marker(aLatLng(p.coordenadas), {
        icon: iconoParqueo(p.nombre, { etiqueta: elegido, elegido }),
        interactive: !!lista,
        keyboard: !!lista,
        title: lista ? p.nombre : '',
        zIndexOffset: elegido ? 500 : 0,
      })
        .on('click', () => this.elegir.emit(p))
        .addTo(this.marcadores);
    }
    if (lista) {
      // Al elegir se acerca a ese; al quitarlo o cambiar la lista, se vuelven a ver todos
      const visto = `${parqueos.map((p) => p.id).sort()}|${parqueo?.id}`;
      if (visto !== this.visto) this.movido = false;
      this.visto = visto;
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
    const conCamino = parqueo && tu && !this.parqueos();
    this.caminoEnMapa?.mostrar(
      conCamino ? this.camino() : null,
      conCamino ? [tu.coordenadas, parqueo.coordenadas] : null,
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

    const lista = this.parqueos();
    if (parqueo && !tu && !lista) {
      const punto = mapa.project(aLatLng(parqueo.coordenadas), ZOOM_PARQUEO);
      const centro = mapa.unproject(punto.subtract([0, corrimiento]), ZOOM_PARQUEO);
      mapa.setView(centro, ZOOM_PARQUEO, { animate: false });
      return;
    }

    const puntos = lista
      ? (parqueo ? [parqueo] : lista).map((p) => p.coordenadas)
      : parqueo && tu
        ? [parqueo.coordenadas, tu.coordenadas, ...(this.camino() ?? [])]
        : PARQUEOS.map((p) => p.coordenadas);
    const lado = parqueo ? MEDIA_ETIQUETA : MARGEN_LADO;
    const arriba = parqueo ? MARGEN_ETIQUETA : MARGEN_PIN;
    if (!puntos.length) return;
    const { arriba: tapaArriba, abajo: tapaAbajo } = this.espacioTapado();
    mapa.fitBounds(L.latLngBounds(puntos.map(aLatLng)), {
      paddingTopLeft: [lado, arriba + tapaArriba + Math.max(0, 2 * corrimiento)],
      paddingBottomRight: [lado, MARGEN_ABAJO + tapaAbajo + Math.max(0, -2 * corrimiento)],
      maxZoom: ZOOM_PARQUEO + 1,
      animate: false,
    });
  }

  private espacioTapado() {
    const { arriba, abajo } = this.tapado();
    const maximo = this.host.clientHeight * (1 - LIBRE_MINIMO);
    const escala = Math.min(1, maximo / Math.max(1, arriba + abajo));
    return { arriba: arriba * escala, abajo: abajo * escala };
  }
}
