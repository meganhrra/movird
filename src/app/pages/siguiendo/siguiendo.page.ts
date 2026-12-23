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
import {
  ESPERA_LLEGADA_MS,
  avanceEnRuta,
  fueraDeRuta,
  llegaste,
  otrosCerca,
} from '../../data/navegacion';
import { Coordenadas, PARQUEOS, Parqueo, buscarParqueo } from '../../data/parqueos';
import { PantallaService } from '../../services/pantalla.service';
import { MovimientoService } from '../../services/movimiento.service';
import { RelojService } from '../../services/reloj.service';
import { Ruta, RutaService } from '../../services/ruta.service';
import { esProblemaUbicacion } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { UbicacionService } from '../../services/ubicacion.service';
import { VibracionService } from '../../services/vibracion.service';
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
// Espacio alrededor de los parqueos al mostrarlos todos en el mapa
const MARGEN_MAPA = 32;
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
  private vibracion = inject(VibracionService);
  private movimiento = inject(MovimientoService);
  protected visible = signal(false);

  readonly tu = this.ubicacion.posicion;
  readonly problemaUbicacion = computed(() => esProblemaUbicacion(this.ubicacion.estado()));
  readonly ruta = signal<Ruta | null>(null);
  readonly buscandoRuta = signal(false);
  // Si la persona movió el mapa con el dedo, ya no la sigue hasta que toque "Volver a centrar"
  readonly movido = signal(false);
  readonly listaAbierta = signal(false);
  readonly hojaBajada = signal(false);
  // Si aún no se sabe dónde está la persona, arriba no hay nada que dejar a la vista
  readonly sePuedeBajar = computed(() => !!this.tu() || !this.problemaUbicacion());
  readonly vozActiva = this.voz.activa;
  // Al llegar, la hoja pregunta si había espacio; si no, muestra otros parqueos cerca
  readonly llegada = signal<'pregunta' | 'otros' | null>(null);
  readonly cercanos = signal<{ parqueo: Parqueo; metros: number }[]>([]);
  private ultimoPedido = -Infinity;
  private avisos = new AvisosDeVoz();

  private mapa = signal<L.Map | null>(null);
  private tuEnMapa?: TuUbicacionEnMapa;
  private caminoEnMapa?: CaminoEnMapa;
  private otrosEnMapa?: L.LayerGroup;
  private detenerRastreo?: () => void;
  private observador?: ResizeObserver;
  // La primera vez salta a ti sin animación; después se desliza con cada posición
  private yaCentrado = false;
  private esperaLlegada?: ReturnType<typeof setTimeout>;

  readonly avance = computed(() => {
    const ruta = this.ruta();
    const tu = this.tu();
    return ruta && tu ? avanceEnRuta(ruta, tu.coordenadas) : null;
  });

  // Lo que va en el cartel de arriba. Sin ruta, la guía es en línea recta
  readonly indicacion = computed(() => {
    const avance = this.avance();
    const tu = this.tu();
    if (this.llegada()) {
      return null;
    }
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

  // Lo que anuncia el lector de pantalla: solo cambia con cada maniobra o al llegar
  readonly anuncio = computed(() => {
    if (this.llegada() === 'pregunta') {
      return `¡Llegaste a ${this.parqueo().nombre}! ¿Había espacio?`;
    }
    const i = this.indicacion();
    return i ? `${i.accion} ${i.calle}` : '';
  });

  // Solo con ruta: acompaña al tiempo que falta, que se calcula con esa posición
  readonly enVivo = computed(() => {
    const tu = this.tu();
    return tu && this.avance() && this.ubicacion.estado() === 'en-vivo'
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

    // Llegaste: vibra, lo dice en voz alta y la hoja pregunta si había espacio. Va antes que los
    // demás efectos para que, al llegar, no se lea el aviso de la última maniobra
    effect(() => {
      const tu = this.tu();
      if (!tu || untracked(this.llegada)) {
        return;
      }
      const resultado = llegaste(tu, this.parqueo().coordenadas);
      untracked(() => {
        if (resultado) {
          this.alLlegar();
        } else if (resultado === null) {
          this.esperaLlegada ??= setTimeout(() => this.alLlegar(), ESPERA_LLEGADA_MS);
        } else {
          this.cancelarEsperaLlegada();
        }
      });
    });

    // Con cada posición: pide la ruta la primera vez, si te saliste del camino o si el servidor
    // no había respondido
    effect(() => {
      const tu = this.tu();
      const avance = this.avance();
      if (!tu || this.llegada()) {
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
      if (!ruta || !avance || this.llegada()) {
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
      const enCamino = !this.llegada();
      const camino = (enCamino && this.avance()?.camino) || null;
      if (!mapa) {
        return;
      }
      this.tuEnMapa?.mostrar(tu);
      this.caminoEnMapa?.mostrar(
        camino,
        enCamino && tu ? [tu.coordenadas, this.parqueo().coordenadas] : null,
      );
      if (tu && !untracked(this.movido)) {
        untracked(() => this.centrar());
      }
    });

    // Los otros parqueos cerca, en el mapa junto al tuyo
    effect(() => {
      const mapa = this.mapa();
      const cercanos = this.cercanos();
      if (!mapa) {
        return;
      }
      this.otrosEnMapa?.remove();
      this.otrosEnMapa = L.layerGroup(
        cercanos.map(({ parqueo }) =>
          L.marker(aLatLng(parqueo.coordenadas), {
            icon: iconoParqueo(parqueo.nombre),
            interactive: false,
            keyboard: false,
          }),
        ),
      ).addTo(mapa);
      if (!untracked(this.movido)) {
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
    this.visible.set(true);
    this.movimiento.reanudar();
    this.detenerRastreo = this.ubicacion.seguir(CADA_MS);
    void this.pantalla.mantenerEncendida();
  }

  // Leaflet mide el mapa al crearlo, pero la animación de Ionic al entrar cambia el tamaño
  ionViewDidEnter() {
    this.mapa()?.invalidateSize();
    this.centrar();
  }

  ionViewWillLeave() {
    this.visible.set(false);
    void this.movimiento.detener();
    this.cancelarEsperaLlegada();
    this.detenerRastreo?.();
    this.voz.callar();
    void this.pantalla.dejarApagar();
  }

  ngOnDestroy() {
    if (this.visible()) {
      void this.movimiento.detener();
    }
    this.cancelarEsperaLlegada();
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

  responder(habiaEspacio: boolean) {
    if (habiaEspacio) {
      this.irADetalles();
      return;
    }
    const tu = this.tu();
    this.cercanos.set(
      otrosCerca(
        PARQUEOS,
        tu?.coordenadas ?? this.parqueo().coordenadas,
        this.parqueo(),
        this.reloj.ahora(),
      ),
    );
    this.llegada.set('otros');
  }

  abrirParqueo(parqueo: Parqueo) {
    void this.navCtrl.navigateForward(['/parqueo', parqueo.id]);
  }

  verMapa() {
    void this.navCtrl.navigateRoot('/mapa');
  }

  irADetalles() {
    void this.navCtrl.navigateBack(['/parqueo', this.parqueo().id]);
  }

  terminar() {
    void this.navCtrl.navigateBack(['/parqueo', this.parqueo().id, 'como-llegar']);
  }

  private alLlegar() {
    this.cancelarEsperaLlegada();
    this.llegada.set('pregunta');
    this.listaAbierta.set(false);
    void this.vibracion.exito();
    void this.voz.decir(`Llegaste a ${this.parqueo().nombre}`);
  }

  private cancelarEsperaLlegada() {
    clearTimeout(this.esperaLlegada);
    this.esperaLlegada = undefined;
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
    // Sin espacio en el parqueo: se ven a la vez tú, el parqueo y los otros cerca
    const cercanos = this.cercanos();
    if (cercanos.length) {
      const puntos = [tu.coordenadas, this.parqueo().coordenadas];
      puntos.push(...cercanos.map(({ parqueo }) => parqueo.coordenadas));
      mapa.fitBounds(L.latLngBounds(puntos.map(aLatLng)), {
        paddingTopLeft: [MARGEN_MAPA, libreArriba + MARGEN_MAPA],
        paddingBottomRight: [MARGEN_MAPA, BAJO_LA_HOJA + MARGEN_MAPA],
        maxZoom: ZOOM_SIGUIENDO,
        animate: false,
      });
      return;
    }
    const libreAbajo = alto - BAJO_LA_HOJA;
    const corrimiento = alto / 2 - (libreArriba + libreAbajo) / 2;
    const punto = mapa.project(aLatLng(tu.coordenadas), ZOOM_SIGUIENDO).add([0, corrimiento]);
    mapa.setView(mapa.unproject(punto, ZOOM_SIGUIENDO), ZOOM_SIGUIENDO, {
      animate: this.yaCentrado && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    this.yaCentrado = true;
  }
}
