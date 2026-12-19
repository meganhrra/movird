import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { navigateOutline } from 'ionicons/icons';
import { enlaceGoogleMaps, enlaceWaze } from '../../data/enlaces';
import { textoMetros, textoMinutos } from '../../data/formato-parqueo';
import { distanciaMetros } from '../../data/geo';
import { Coordenadas, Parqueo, buscarParqueo } from '../../data/parqueos';
import { Ruta, RutaService } from '../../services/ruta.service';
import { UbicacionService } from '../../services/ubicacion.service';

// Muestra la ruta por calles desde donde estás hasta el parqueo (o la línea recta, si el servidor
// de rutas no responde) y la abre en Google Maps o Waze. "Seguir en MoviRD" todavía solo avisa
@Component({
  selector: 'app-como-llegar',
  templateUrl: './como-llegar.page.html',
  styleUrls: ['./como-llegar.page.scss'],
  standalone: false,
})
export class ComoLlegarPage {
  // Llega de la ruta /parqueo/:id/como-llegar; el guard parqueoExiste ya lo comprobó
  readonly id = input.required<string>();

  readonly parqueo = computed(() => buscarParqueo(this.id()) as Parqueo);
  readonly googleMaps = computed(() => enlaceGoogleMaps(this.parqueo()));
  readonly waze = computed(() => enlaceWaze(this.parqueo()));

  private toastCtrl = inject(ToastController);
  private ubicacion = inject(UbicacionService);
  private rutas = inject(RutaService);
  private detenerRastreo?: () => void;
  private rutaPedida = false;

  readonly tu = this.ubicacion.posicion;
  readonly buscando = computed(() => this.ubicacion.estado() === 'buscando');
  readonly ruta = signal<Ruta | null>(null);
  readonly camino = computed(() => this.ruta()?.linea ?? null);
  // Lo que mide la línea recta del mapa, desde ti hasta el parqueo
  readonly distancia = computed(() => {
    const tu = this.tu();
    return tu ? textoMetros(distanciaMetros(tu.coordenadas, this.parqueo().coordenadas)) : null;
  });
  readonly tiempo = computed(() => {
    const ruta = this.ruta();
    return ruta
      ? { minutos: textoMinutos(ruta.duracion), metros: textoMetros(ruta.distancia) }
      : null;
  });

  constructor() {
    addIcons({ navigateOutline });

    // La ruta se pide una vez por visita, con la primera posición; las siguientes solo mueven tu
    // punto. Así no se le pide al servidor una ruta nueva cada pocos segundos
    effect(() => {
      const tu = this.tu();
      if (tu && !this.rutaPedida) {
        this.rutaPedida = true;
        void untracked(() => this.pedirRuta(tu.coordenadas));
      }
    });
  }

  // Para llegar hace falta saber dónde estás: el permiso se pide aquí, al abrir Cómo llegar
  ionViewWillEnter() {
    this.rutaPedida = false;
    this.detenerRastreo = this.ubicacion.seguir();
  }

  ionViewWillLeave() {
    this.detenerRastreo?.();
  }

  private async pedirRuta(desde: Coordenadas) {
    this.ruta.set(await this.rutas.calcular(desde, this.parqueo().coordenadas));
  }

  async seguir(): Promise<void> {
    const aviso = await this.toastCtrl.create({
      message: 'Muy pronto podrás seguir la ruta aquí.',
      duration: 2000,
      position: 'top',
    });
    await aviso.present();
  }
}
