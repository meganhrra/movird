import { Component, computed, inject, input, signal } from '@angular/core';
import { ModalController, ScrollCustomEvent, ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  callOutline,
  carOutline,
  cardOutline,
  enterOutline,
  heart,
  heartOutline,
  locateOutline,
  locationSharp,
  navigateOutline,
  paperPlaneOutline,
  timeOutline,
} from 'ionicons/icons';
import { abrirEnviarParqueo } from '../../components/compartir-cerca/compartir-cerca.component';
import { enlaceTelefono } from '../../data/enlaces';
import { textoHace, textoHorarioSemana } from '../../data/formato-parqueo';
import { Parqueo, buscarParqueo } from '../../data/parqueos';
import { BluetoothService } from '../../services/bluetooth.service';
import { FavoritosService } from '../../services/favoritos.service';
import { cambiarFavoritoConAviso } from '../../shared/favorito-con-aviso';

// Deben coincidir con detalles.page.scss
const ALTO_FOTO = 300;
const ALTO_BARRA = 64;

@Component({
  selector: 'app-detalles',
  templateUrl: './detalles.page.html',
  styleUrls: ['./detalles.page.scss'],
  standalone: false,
})
export class DetallesPage {
  // Llega de la ruta /parqueo/:id; el guard parqueoExiste ya comprobó que el parqueo existe
  readonly id = input.required<string>();

  private favoritos = inject(FavoritosService);
  private toastCtrl = inject(ToastController);
  private modalCtrl = inject(ModalController);

  // Enviar por Bluetooth solo existe en la app instalada, no en el navegador
  readonly puedeEnviar = inject(BluetoothService).disponible;

  readonly parqueo = computed(() => buscarParqueo(this.id()) as Parqueo);
  readonly esFavorito = computed(() => this.favoritos.esFavorito(this.parqueo().id));
  readonly horarioSemana = computed(() => textoHorarioSemana(this.parqueo()));
  readonly telefono = computed(() => enlaceTelefono(this.parqueo()));

  readonly textoHace = textoHace;

  // Pasa a true cuando la foto ya casi no se ve
  readonly bajado = signal(false);

  constructor() {
    addIcons({
      callOutline,
      carOutline,
      cardOutline,
      enterOutline,
      heart,
      heartOutline,
      locateOutline,
      locationSharp,
      navigateOutline,
      paperPlaneOutline,
      timeOutline,
    });
  }

  alDeslizar(evento: ScrollCustomEvent) {
    this.bajado.set(evento.detail.scrollTop > ALTO_FOTO - ALTO_BARRA);
  }

  cambiarFavorito(): Promise<void> {
    return cambiarFavoritoConAviso(this.favoritos, this.toastCtrl, this.parqueo().id);
  }

  enviar(): Promise<void> {
    return abrirEnviarParqueo(this.modalCtrl, this.parqueo());
  }
}
