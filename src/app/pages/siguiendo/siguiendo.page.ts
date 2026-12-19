import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NavController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  chevronDownOutline,
  closeOutline,
  locationSharp,
  navigateOutline,
  volumeHighOutline,
  volumeMuteOutline,
} from 'ionicons/icons';
import * as L from 'leaflet';
import { AvisosDeVoz, fraseDeVoz } from '../../data/avisos-de-voz';
import { textoHora, textoMetros, textoMinutos } from '../../data/formato-parqueo';
import { distanciaMetros } from '../../data/geo';
import { ICONOS_DE_GIRO, iconoDeFlecha, indicacion, nombreCorto } from '../../data/indicaciones';
import { avanceEnRuta, fueraDeRuta } from '../../data/navegacion';
import { Coordenadas, Parqueo, buscarParqueo } from '../../data/parqueos';
import { PantallaService } from '../../services/pantalla.service';
import { RelojService } from '../../services/reloj.service';
import { Ruta, RutaService } from '../../services/ruta.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { VozService } from '../../services/voz.service';
import {
  CaminoEnMapa,
  TuUbicacionEnMapa,
  aLatLng,
  crearMapa,
  iconoParqueo,
} from '../../shared/mapa-osm';

// Mientras guía, la ubicación se lee cada 2 s (en el resto de la app, cada 5 s)
const CADA_MS = 2_000;
const ZOOM_SIGUIENDO = 17;
// El mapa pasa por debajo de la hoja hasta este punto (sus esquinas redondeadas lo dejan ver)
const BAJO_LA_HOJA = 20;
// Si te sales del camino, se pide otra ruta como mucho cada 10 s. Si el servidor no respondió,
// se vuelve a probar a los 30 s y, mientras tanto, la guía es en línea recta
export const NUEVA_RUTA_MS = 10_000;
export const REINTENTO_MS = 30_000;

// Te guía hasta el parqueo: la próxima indicación arriba, el mapa que te sigue y, abajo, cuánto
// falta y a qué hora llegas
@Component({
  selector: 'app-siguiendo',
  templateUrl: './siguiendo.page.html',
  styleUrls: ['./siguiendo.page.scss'],
  standalone: false,
})
export class SiguiendoPage implements OnInit, OnDestroy {
  @ViewChild('visor', { static: true }) visor!: ElementRef<HTMLElement>;
  @ViewChild('arriba', { static: true, read: ElementRef }) arriba!: ElementRef<HTMLElement>;

  // Llega de la ruta /parqueo/:id/siguiendo; el guard parqueoExiste ya lo comprobó
  readonly id = input.required<string>();
  readonly parqueo = computed(() => buscarParqueo(this.id()) as Parqueo);

  private ubicacion = inject(UbicacionService);
  private rutas = inject(RutaService);
  private reloj = inject(RelojService);
  private navCtrl = inject(NavController);
  private voz = inject(VozService);
  private pantalla = inject(PantallaService);

  readonly tu = this.ubicacion.posicion;
  readonly ruta = signal<Ruta | null>(null);
  readonly buscandoRuta = signal(false);
  // Si la persona movió el mapa con el dedo, ya no la sigue hasta que toque "Volver a centrar"
  readonly movido = signal(false);
  readonly listaAbierta = signal(false);
  readonly vozActiva = this.voz.activa;
  private ultimoPedido = -Infinity;
  private avisos = new AvisosDeVoz();

  private mapa = signal<L.Map | null>(null);
  private tuEnMapa?: TuUbicacionEnMapa;
  private caminoEnMapa?: CaminoEnMapa;
  private detenerRastreo?: () => void;
  private observador?: ResizeObserver;
  // La primera vez salta a ti sin animación; después se desliza con cada posición
  private yaCentrado = false;

  readonly avance = computed(() => {
    const ruta = this.ruta();
    const tu = this.tu();
    return ruta && tu ? avanceEnRuta(ruta, tu.coordenadas) : null;
  });

  // Lo que va en el cartel de arriba. Sin ruta, la guía es en línea recta
  readonly indicacion = computed(() => {
    const avance = this.avance();
    const tu = this.tu();
    if (avance) {
      const { flecha, accion } = indicacion(avance.paso, this.parqueo().nombre);
      return {
        icono: iconoDeFlecha(flecha),
        distancia: textoMetros(avance.hastaElPaso),
        accion,
        calle: avance.paso.tipo === 'arrive' ? '' : nombreCorto(avance.paso.calle),
      };
    }
    if (tu && !this.buscandoRuta()) {
      return {
        icono: 'navigate-outline',
        distancia: textoMetros(distanciaMetros(tu.coordenadas, this.parqueo().coordenadas)),
        accion: 'Ve hacia el parqueo',
        calle: 'En línea recta',
      };
    }
    return null;
  });

  readonly resumen = computed(() => {
    const avance = this.avance();
    if (avance) {
      const hora = new Date(this.reloj.ahora().getTime() + avance.duracionRestante * 1000);
      return {
        titulo: textoMinutos(avance.duracionRestante),
        detalle: `${textoMetros(avance.restante)} · Llegas a las ${textoHora(hora.getHours(), hora.getMinutes())}`,
      };
    }
    if (!this.tu()) {
      return { titulo: 'Buscando dónde estás…', detalle: '' };
    }
    if (this.buscandoRuta()) {
      return { titulo: 'Buscando la ruta…', detalle: '' };
    }
    return {
      titulo: 'No se pudo cargar la ruta',
      detalle: 'Te guiamos en línea recta mientras tanto.',
    };
  });

  // Primero la calle en la que vas y después cada maniobra con lo que se recorre hasta la siguiente
  readonly lista = computed(() => {
    const ruta = this.ruta();
    const avance = this.avance();
    if (!ruta || !avance) {
      return [];
    }
    const actual = ruta.pasos[avance.indice - 1];
    const filas = [
      {
        icono: iconoDeFlecha('recto'),
        accion: 'Sigue derecho',
        calle: nombreCorto(actual.calle),
        distancia: textoMetros(avance.hastaElPaso),
      },
    ];
    for (const paso of ruta.pasos.slice(avance.indice)) {
      const esLlegada = paso.tipo === 'arrive';
      const { flecha, accion } = indicacion(paso, this.parqueo().nombre);
      filas.push({
        icono: iconoDeFlecha(flecha),
        accion,
        calle: esLlegada ? this.entrada() : nombreCorto(paso.calle),
        distancia: esLlegada ? '' : textoMetros(paso.distancia),
      });
    }
    return filas;
  });

  readonly resumenLista = computed(() => {
    const avance = this.avance();
    return avance
      ? `${textoMinutos(avance.duracionRestante)} · ${textoMetros(avance.restante)} hasta ${this.parqueo().nombre}`
      : '';
  });

  readonly enVivo = computed(() => {
    const tu = this.tu();
    return tu && this.ubicacion.estado() === 'en-vivo'
      ? `En vivo · ±${Math.round(tu.precision)} m`
      : null;
  });

  readonly entrada = computed(() => {
    const entrada = this.parqueo().entrada;
    return `Entrada ${entrada.charAt(0).toLowerCase()}${entrada.slice(1)}`;
  });

  constructor() {
    addIcons({
      chevronDownOutline,
      closeOutline,
      locationSharp,
      navigateOutline,
      volumeHighOutline,
      volumeMuteOutline,
      ...ICONOS_DE_GIRO,
    });

    // Con cada posición: pide la ruta la primera vez, si te saliste del camino o si el servidor
    // no había respondido
    effect(() => {
      const tu = this.tu();
      const avance = this.avance();
      if (!tu) {
        return;
      }
      untracked(() => {
        const ruta = this.ruta();
        const hace = Date.now() - this.ultimoPedido;
        const falta = ruta
          ? !!avance && fueraDeRuta(avance, tu.precision) && hace >= NUEVA_RUTA_MS
          : hace >= REINTENTO_MS;
        if (falta && !this.buscandoRuta()) {
          void this.pedirRuta(tu.coordenadas);
        }
      });
    });

    // Lee cada maniobra al acercarte, sin repetirla con cada posición
    effect(() => {
      const ruta = this.ruta();
      const avance = this.avance();
      if (!ruta || !avance) {
        return;
      }
      const frase = this.avisos.siguiente(ruta, avance, this.parqueo().nombre);
      if (frase) {
        void this.voz.decir(frase);
      }
    });

    // Tu punto y lo que falta del camino; mientras no se mueva el mapa, te sigue
    effect(() => {
      const mapa = this.mapa();
      const tu = this.tu();
      const camino = this.avance()?.camino ?? null;
      if (!mapa) {
        return;
      }
      this.tuEnMapa?.mostrar(tu);
      this.caminoEnMapa?.mostrar(camino, tu ? [tu.coordenadas, this.parqueo().coordenadas] : null);
      if (tu && !untracked(this.movido)) {
        untracked(() => this.centrar());
      }
    });
  }

  ngOnInit() {
    const mapa = crearMapa(this.visor.nativeElement);
    mapa.attributionControl.setPosition('bottomleft');
    const p = this.parqueo();
    L.marker(aLatLng(p.coordenadas), {
      icon: iconoParqueo(p.nombre, { etiqueta: true, elegido: true }),
      interactive: false,
      keyboard: false,
    }).addTo(mapa);
    mapa.setView(aLatLng(p.coordenadas), ZOOM_SIGUIENDO);
    this.caminoEnMapa = new CaminoEnMapa(mapa);
    this.tuEnMapa = new TuUbicacionEnMapa(mapa);
    // Con los eventos del mapa no se distingue un movimiento de la persona de uno del código
    L.DomEvent.on(mapa.getContainer(), 'pointerdown wheel keydown', () => this.movido.set(true));
    this.mapa.set(mapa);

    // Al girar el teléfono o cambiar el alto del cartel, Leaflet tiene que volver a medir el mapa
    this.observador = new ResizeObserver(() => {
      mapa.invalidateSize();
      if (!this.movido()) {
        this.centrar();
      }
    });
    this.observador.observe(this.visor.nativeElement);
    this.observador.observe(this.arriba.nativeElement);
  }

  ionViewWillEnter() {
    this.detenerRastreo = this.ubicacion.seguir(CADA_MS);
    void this.pantalla.mantenerEncendida();
  }

  // Leaflet mide el mapa al crearlo, pero la animación de Ionic al entrar cambia el tamaño
  ionViewDidEnter() {
    this.mapa()?.invalidateSize();
    this.centrar();
  }

  ionViewWillLeave() {
    this.detenerRastreo?.();
    this.voz.callar();
    void this.pantalla.dejarApagar();
  }

  ngOnDestroy() {
    this.observador?.disconnect();
    this.mapa()?.remove();
  }

  volverACentrar() {
    this.movido.set(false);
    this.centrar();
  }

  // Al encenderla dice enseguida la próxima maniobra, así se sabe que funciona
  async cambiarVoz() {
    const activa = !this.vozActiva();
    await this.voz.cambiar(activa);
    const avance = this.avance();
    if (activa && avance) {
      void this.voz.decir(fraseDeVoz(avance, this.parqueo().nombre));
    }
  }

  terminar() {
    void this.navCtrl.navigateBack(['/parqueo', this.parqueo().id, 'como-llegar']);
  }

  private async pedirRuta(desde: Coordenadas) {
    this.ultimoPedido = Date.now();
    this.buscandoRuta.set(true);
    const nueva = await this.rutas.calcular(desde, this.parqueo().coordenadas);
    // Si falla al pedir otra, se queda la que había
    if (nueva) {
      this.ruta.set(nueva);
    }
    this.buscandoRuta.set(false);
  }

  // Tu punto queda a la mitad del espacio libre, entre el cartel de arriba y la hoja de abajo
  private centrar() {
    const mapa = this.mapa();
    const tu = this.tu();
    const alto = this.visor.nativeElement.clientHeight;
    if (!mapa || !tu || alto === 0) {
      return;
    }
    const libreArriba = this.arriba.nativeElement.offsetHeight;
    const libreAbajo = alto - BAJO_LA_HOJA;
    const corrimiento = alto / 2 - (libreArriba + libreAbajo) / 2;
    const punto = mapa.project(aLatLng(tu.coordenadas), ZOOM_SIGUIENDO).add([0, corrimiento]);
    mapa.setView(mapa.unproject(punto, ZOOM_SIGUIENDO), ZOOM_SIGUIENDO, {
      animate: this.yaCentrado,
    });
    this.yaCentrado = true;
  }
}
