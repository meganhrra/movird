import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  CENTRO_MARCADORES,
  IMAGEN_MAPA,
  PuntoEnImagen,
  marcadorEnImagen,
} from '../../data/mapa-imagen';
import { Parqueo } from '../../data/parqueos';

// Igual que el Mapa: 1 punto de pantalla por cada 5 píxeles de la imagen (más o menos)
const ESCALA_MINIMA = 0.21;
// Espacio que se deja entre un punto y el borde. A los lados cuenta la mitad de la etiqueta
// (unos 70 en un nombre largo) y arriba su alto (58), para que nunca se corte
const MARGEN = 16;
const MEDIA_ETIQUETA = 70;
const ALTO_ETIQUETA = 58;

interface Punto {
  x: number;
  y: number;
}

interface Vista {
  ancho: number;
  x: number;
  y: number;
  marca: Punto;
  ruta?: { tu: Punto; puntos: string };
}

// Con ruta, también dibuja la ubicación del usuario y el camino hasta el parqueo
@Component({
  selector: 'app-mapa-parqueo',
  standalone: true,
  template: `
    <img
      [src]="imagen.src"
      [alt]="'Mapa de la zona de ' + parqueo().nombre"
      draggable="false"
      [style.width.px]="vista().ancho"
      [style.left.px]="vista().x"
      [style.top.px]="vista().y"
    />
    @if (marcador()) {
      @if (vista().ruta; as ruta) {
        <svg class="ruta" aria-hidden="true">
          <polyline class="borde" [attr.points]="ruta.puntos" />
          <polyline [attr.points]="ruta.puntos" />
        </svg>
        <span
          class="tu"
          [style.left.px]="ruta.tu.x"
          [style.top.px]="ruta.tu.y"
          aria-hidden="true"
        ></span>
      }
      <span class="marca" [style.left.px]="vista().marca.x" [style.top.px]="vista().marca.y">
        <span class="halo" aria-hidden="true"></span>
        <span class="etiqueta" aria-hidden="true">{{ parqueo().nombre }}</span>
      </span>
    }
  `,
  styleUrls: ['./mapa-parqueo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapaParqueoComponent {
  readonly parqueo = input.required<Parqueo>();
  // Altura, como fracción del alto del cuadro, donde se quiere el centro de lo que se muestra
  readonly ancla = input(0.5);
  readonly escala = input(ESCALA_MINIMA);
  readonly ruta = input<readonly PuntoEnImagen[]>();

  protected readonly imagen = IMAGEN_MAPA;
  private tamano = signal({ ancho: 0, alto: 0 });

  protected marcador = computed(() => marcadorEnImagen(this.parqueo()));

  // Sin marcador (Los Jardines) se muestra la zona del centro, sin etiqueta ni ruta
  protected vista = computed<Vista>(() => {
    const { ancho, alto } = this.tamano();
    const marcador = this.marcador();
    const ruta = marcador ? this.ruta() : undefined;
    const destino = marcador ?? CENTRO_MARCADORES;
    const puntos = ruta?.length ? [...ruta, destino] : [destino];

    const xs = puntos.map((p) => p.x);
    const ys = puntos.map((p) => p.y);
    const caja = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      ancho: (Math.max(...xs) - Math.min(...xs)) * IMAGEN_MAPA.ancho,
      alto: (Math.max(...ys) - Math.min(...ys)) * IMAGEN_MAPA.alto,
    };

    // Se aleja lo necesario para que quepa todo, sin dejar bordes vacíos
    const cubre = Math.max(ancho / IMAGEN_MAPA.ancho, alto / IMAGEN_MAPA.alto);
    const cabe = Math.min(
      caja.ancho ? (ancho - 2 * (MARGEN + MEDIA_ETIQUETA)) / caja.ancho : Infinity,
      caja.alto ? (alto - 2 * MARGEN - ALTO_ETIQUETA) / caja.alto : Infinity,
    );
    const escala = Math.max(Math.min(this.escala(), cabe), cubre);

    const anchoImagen = IMAGEN_MAPA.ancho * escala;
    const altoImagen = IMAGEN_MAPA.alto * escala;
    const aPantalla = (p: PuntoEnImagen, x: number, y: number): Punto => ({
      x: x + p.x * anchoImagen,
      y: y + p.y * altoImagen,
    });

    const centro = {
      x: caja.x + caja.ancho / IMAGEN_MAPA.ancho / 2,
      y: caja.y + caja.alto / IMAGEN_MAPA.alto / 2,
    };
    let x = ancho / 2 - centro.x * anchoImagen;
    let y = alto * this.ancla() - centro.y * altoImagen;

    // El parqueo siempre a la vista, aunque parte de la ruta salga de la pantalla
    const lado = MARGEN + (marcador ? MEDIA_ETIQUETA : 0);
    const marca = aPantalla(destino, x, y);
    x += Math.max(0, lado - marca.x) - Math.max(0, marca.x - (ancho - lado));
    y += Math.max(0, MARGEN + ALTO_ETIQUETA - marca.y) - Math.max(0, marca.y - (alto - MARGEN));

    x = limitar(x, ancho - anchoImagen);
    y = limitar(y, alto - altoImagen);
    const enPantalla = ruta?.map((p) => aPantalla(p, x, y));
    return {
      ancho: anchoImagen,
      x,
      y,
      marca: aPantalla(destino, x, y),
      ruta: enPantalla?.length
        ? { tu: enPantalla[0], puntos: enPantalla.map((p) => `${p.x},${p.y}`).join(' ') }
        : undefined,
    };
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const observador = new ResizeObserver(() =>
      this.tamano.set({ ancho: host.clientWidth, alto: host.clientHeight }),
    );
    observador.observe(host);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
  }
}

// Mantiene la imagen dentro del cuadro: entre (cuadro − imagen) y 0
function limitar(valor: number, minimo: number): number {
  return Math.min(0, Math.max(minimo, valor));
}
