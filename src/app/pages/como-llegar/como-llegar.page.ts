import { Component, computed, inject, input } from '@angular/core';
import { ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { navigateOutline } from 'ionicons/icons';
import { enlaceGoogleMaps, enlaceWaze } from '../../data/enlaces';
import { textoMetros } from '../../data/formato-parqueo';
import { distanciaMetros } from '../../data/geo';
import { Parqueo, buscarParqueo } from '../../data/parqueos';
import { UbicacionService } from '../../services/ubicacion.service';

// Muestra dónde estás y la línea recta hasta el parqueo, y abre la ruta en Google Maps o Waze.
// "Seguir en MoviRD" (seguimiento en vivo y aviso al llegar) todavía solo avisa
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
  private detenerRastreo?: () => void;

  readonly tu = this.ubicacion.posicion;
  readonly buscando = computed(() => this.ubicacion.estado() === 'buscando');
  // Lo que mide la línea recta del mapa, desde ti hasta el parqueo
  readonly distancia = computed(() => {
    const tu = this.tu();
    return tu ? textoMetros(distanciaMetros(tu.coordenadas, this.parqueo().coordenadas)) : null;
  });

  constructor() {
    addIcons({ navigateOutline });
  }

  // Para llegar hace falta saber dónde estás: el permiso se pide aquí, al abrir Cómo llegar
  ionViewWillEnter() {
    this.detenerRastreo = this.ubicacion.seguir();
  }

  ionViewWillLeave() {
    this.detenerRastreo?.();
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
