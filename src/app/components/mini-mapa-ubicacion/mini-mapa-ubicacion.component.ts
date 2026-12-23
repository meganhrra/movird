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
} from '@angular/core';
import * as L from 'leaflet';
import type { Posicion } from '../../services/ubicacion.service';
import { TuUbicacionEnMapa, aLatLng, crearMapa } from '../../shared/mapa-osm';

// Con buena precisión el círculo sería un punto: se ven al menos 150 m para reconocer la calle
const LADO_MINIMO_M = 150;
const MARGEN = 16;

// Mapa pequeño de Tu ubicación: el punto azul y el círculo de precisión, siempre entero
@Component({
  selector: 'app-mini-mapa-ubicacion',
  standalone: true,
  template: '',
  styleUrls: ['./mini-mapa-ubicacion.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MiniMapaUbicacionComponent {
  readonly posicion = input.required<Posicion>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mapa = signal<L.Map | null>(null);
  private tuUbicacion?: TuUbicacionEnMapa;

  constructor() {
    // Después de dibujarse, para que Leaflet encuentre el cuadro con su tamaño
    afterNextRender(() => {
      const mapa = crearMapa(this.host, { quieto: true });
      this.tuUbicacion = new TuUbicacionEnMapa(mapa);
      this.mapa.set(mapa);
    });

    effect(() => {
      if (this.mapa()) {
        this.tuUbicacion?.mostrar(this.posicion());
        this.encuadrar();
      }
    });

    // La animación de Ionic al entrar cambia el tamaño después de crear el mapa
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

  private encuadrar() {
    const mapa = this.mapa();
    if (!mapa || this.host.clientHeight === 0) {
      return;
    }
    const { coordenadas, precision } = this.posicion();
    const zona = L.latLng(aLatLng(coordenadas)).toBounds(Math.max(LADO_MINIMO_M, precision * 2));
    mapa.fitBounds(zona, { padding: [MARGEN, MARGEN], animate: false });
  }
}
