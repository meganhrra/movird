import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavController, RefresherCustomEvent } from '@ionic/angular/lazy';
import {
  textoAltitud,
  textoCoordenada,
  textoEstadoUbicacion,
  textoPrecision,
  textoPrecisionEnPalabras,
  textoRumbo,
  textoVelocidad,
} from '../../data/formato-ubicacion';
import { UbicacionService } from '../../services/ubicacion.service';
import { esProblemaUbicacion } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { ahoraCadaSegundo } from '../../shared/ahora-cada-segundo';
import { MovimientoService } from '../../services/movimiento.service';

const SIN_DATOS = 'Sin datos';

@Component({
  selector: 'app-tu-ubicacion',
  templateUrl: './tu-ubicacion.page.html',
  styleUrls: ['./tu-ubicacion.page.scss'],
  standalone: false,
})
export class TuUbicacionPage {
  protected ubicacion = inject(UbicacionService);
  private movimiento = inject(MovimientoService);
  private nav = inject(NavController);

  readonly posicion = this.ubicacion.posicion;
  readonly estado = this.ubicacion.estado;
  readonly precisionBaja = this.ubicacion.precisionBaja;
  readonly hayProblema = computed(() => esProblemaUbicacion(this.estado()));

  // Solo mientras la pantalla se ve: el reloj de "hace 3 s" y el rastreo
  protected visible = signal(false);
  private ahora = ahoraCadaSegundo(() => this.visible());
  private detener?: () => void;
  // Si la persona sale antes de que se resuelva el permiso, no se debe empezar a seguir
  private vuelta = 0;

  readonly latitud = computed(() => this.coordenada('lat'));
  readonly longitud = computed(() => this.coordenada('lng'));
  readonly precision = computed(() => textoPrecision(this.posicion()?.precision ?? 0));
  readonly enPalabras = computed(() => textoPrecisionEnPalabras(this.posicion()?.precision ?? 0));
  readonly estadoTexto = computed(() =>
    textoEstadoUbicacion(
      this.estado(),
      this.precisionBaja(),
      this.posicion()?.hora ?? null,
      this.ahora(),
    ),
  );

  // El iPhone no da la velocidad ni el rumbo hasta que la persona se mueve. Las filas salen
  // siempre, igual que en la ventanita del mapa, para que no aparezcan de golpe
  readonly extras = computed(() => {
    const p = this.posicion();
    if (!p) {
      return [];
    }
    return [
      { titulo: 'Altitud', valor: p.altitud === null ? SIN_DATOS : textoAltitud(p.altitud) },
      {
        titulo: 'Velocidad',
        valor: p.velocidad === null ? SIN_DATOS : textoVelocidad(p.velocidad),
      },
      { titulo: 'Rumbo', valor: p.rumbo === null ? SIN_DATOS : textoRumbo(p.rumbo) },
    ];
  });

  constructor() {
    let detectadas = this.movimiento.sacudidasDetectadas();
    effect(() => {
      const actuales = this.movimiento.sacudidasDetectadas();
      if (actuales !== detectadas) {
        detectadas = actuales;
        untracked(() => {
          if (this.visible()) {
            void this.ubicacion.pedir();
          }
        });
      }
    });
  }

  // En una página, el rastreo empieza al entrar y se detiene en ionViewWillLeave:
  // en Ionic la página no se destruye al navegar hacia adelante
  ionViewWillEnter() {
    this.visible.set(true);
    void this.iniciar();
    this.movimiento.reanudar();
  }

  ionViewWillLeave() {
    this.vuelta++;
    this.visible.set(false);
    this.detenerRastreo();
    void this.movimiento.detener();
  }

  protected gestionarSensor() {
    void this.nav.navigateForward('/configuracion', { queryParams: { acceso: 'movimiento' } });
  }
  async actualizar(event: RefresherCustomEvent) {
    await this.iniciar();
    event.target.complete();
  }
  // También es lo que hacen "Activar" e "Intentar de nuevo"
  async iniciar() {
    const vuelta = ++this.vuelta;
    this.detenerRastreo();
    // Primero una lectura: ahí se pide el permiso (la ventana de Android) si hace falta
    await this.ubicacion.pedir();
    if (vuelta === this.vuelta && !this.hayProblema()) {
      this.detener = this.ubicacion.seguir();
    }
  }

  private detenerRastreo() {
    this.detener?.();
    this.detener = undefined;
  }

  private coordenada(eje: 'lat' | 'lng'): string {
    const posicion = this.posicion();
    return posicion ? textoCoordenada(posicion.coordenadas[eje], eje) : '—';
  }
}
