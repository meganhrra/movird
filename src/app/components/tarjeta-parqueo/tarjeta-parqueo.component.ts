import { Component, Input, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  IonicModule,
  ModalController,
  ToastController,
} from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  chevronForwardOutline,
  closeOutline,
  heart,
  heartOutline,
  mapOutline,
  paperPlaneOutline,
} from 'ionicons/icons';
import { Parqueo } from '../../data/parqueos';
import { BluetoothService } from '../../services/bluetooth.service';
import { FavoritosService } from '../../services/favoritos.service';
import { MENSAJE_SIN_CONEXION } from '../../services/sincronizacion.service';
import { abrirEnviarParqueo } from '../compartir-cerca/compartir-cerca.component';

@Component({
  selector: 'app-tarjeta-parqueo',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './tarjeta-parqueo.component.html',
  styleUrls: ['./tarjeta-parqueo.component.scss'],
})
export class TarjetaParqueoComponent implements OnDestroy {
  @Input({ required: true }) parqueo!: Parqueo;
  // Id de un botón flotante de la pantalla, para que el aviso salga encima y no lo tape
  @Input() anclaAviso?: string;

  private actionSheetCtrl = inject(ActionSheetController);
  private modalCtrl = inject(ModalController);
  private bluetooth = inject(BluetoothService);
  private toastCtrl = inject(ToastController);
  private router = inject(Router);
  private favoritos = inject(FavoritosService);

  private temporizador?: ReturnType<typeof setTimeout>;
  private inicioX = 0;
  private inicioY = 0;

  constructor() {
    addIcons({
      carSportOutline,
      chevronForwardOutline,
      closeOutline,
      heart,
      heartOutline,
      mapOutline,
      paperPlaneOutline,
    });
  }

  ngOnDestroy() {
    this.cancelarPulsacion();
  }

  // La pulsación larga usa eventos pointer y no GestureController: con threshold 0,
  // GestureController captura el dedo y ion-item-sliding ya no puede deslizar
  iniciarPulsacion(event: PointerEvent) {
    this.cancelarPulsacion();
    this.inicioX = event.clientX;
    this.inicioY = event.clientY;
    this.temporizador = setTimeout(() => this.abrirOpciones(), 500);
  }

  // Si el dedo se mueve (swipe o scroll), ya no es una pulsación larga
  revisarMovimiento(event: PointerEvent) {
    const dx = Math.abs(event.clientX - this.inicioX);
    const dy = Math.abs(event.clientY - this.inicioY);
    if (dx > 10 || dy > 10) {
      this.cancelarPulsacion();
    }
  }

  cancelarPulsacion() {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = undefined;
    }
  }

  esFavorito(): boolean {
    return this.favoritos.esFavorito(this.parqueo.id);
  }

  async cambiarFavorito() {
    const favorito = !this.esFavorito();
    const { sinConexion } = await this.favoritos.cambiar(this.parqueo.id, favorito);

    const accion = favorito ? 'Guardado en favoritos' : 'Quitado de favoritos';
    const aviso = await this.toastCtrl.create({
      message: sinConexion ? MENSAJE_SIN_CONEXION : accion,
      duration: sinConexion ? 3000 : 1500,
      position: 'bottom',
      positionAnchor: this.anclaAviso,
    });
    await aviso.present();
  }

  private async abrirOpciones() {
    this.temporizador = undefined;
    const hoja = await this.actionSheetCtrl.create({
      header: this.parqueo.nombre,
      subHeader: `${this.parqueo.tipo} · ${this.parqueo.distancia}`,
      cssClass: 'hoja-movird',
      buttons: [
        {
          text: 'Ver en el mapa',
          icon: 'map-outline',
          handler: () => {
            this.router.navigate(['/mapa'], { queryParams: { id: this.parqueo.id } });
          },
        },
        {
          text: this.esFavorito() ? 'Quitar de favoritos' : 'Guardar en favoritos',
          icon: this.esFavorito() ? 'heart-outline' : 'heart',
          handler: () => {
            this.cambiarFavorito();
          },
        },
        ...(this.bluetooth.disponible
          ? [
              {
                text: 'Enviar a un teléfono cercano',
                icon: 'paper-plane-outline',
                handler: () => {
                  void abrirEnviarParqueo(this.modalCtrl, this.parqueo);
                },
              },
            ]
          : []),
        { text: 'Cancelar', icon: 'close-outline', role: 'cancel' },
      ],
    });
    await hoja.present();
  }
}
