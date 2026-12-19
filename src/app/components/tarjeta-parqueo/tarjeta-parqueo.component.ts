import { Component, OnDestroy, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ActionSheetController,
  IonicModule,
  ModalController,
  ToastController,
} from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  closeOutline,
  heart,
  heartOutline,
  mapOutline,
  paperPlaneOutline,
} from 'ionicons/icons';
import { textoDistanciaA } from '../../data/formato-parqueo';
import { Parqueo } from '../../data/parqueos';
import { BluetoothService } from '../../services/bluetooth.service';
import { FavoritosService } from '../../services/favoritos.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { DistanciaPipe } from '../../shared/distancia.pipe';
import { cambiarFavoritoConAviso } from '../../shared/favorito-con-aviso';
import { PrecioPipe } from '../../shared/precio.pipe';
import { HorarioParqueoComponent } from '../horario-parqueo/horario-parqueo.component';
import { abrirEnviarParqueo } from '../compartir-cerca/compartir-cerca.component';

@Component({
  selector: 'app-tarjeta-parqueo',
  standalone: true,
  imports: [IonicModule, RouterLink, HorarioParqueoComponent, DistanciaPipe, PrecioPipe],
  templateUrl: './tarjeta-parqueo.component.html',
  styleUrls: ['./tarjeta-parqueo.component.scss'],
})
export class TarjetaParqueoComponent implements OnDestroy {
  readonly parqueo = input.required<Parqueo>();
  // Id de un botón flotante de la pantalla, para que el aviso salga encima y no lo tape
  readonly anclaAviso = input<string>();
  // En Compartir › Parqueo recibido las acciones van debajo de la tarjeta, no dentro
  readonly conAcciones = input(true);

  private actionSheetCtrl = inject(ActionSheetController);
  private modalCtrl = inject(ModalController);
  private bluetooth = inject(BluetoothService);
  private toastCtrl = inject(ToastController);
  private router = inject(Router);
  private favoritos = inject(FavoritosService);
  private ubicacion = inject(UbicacionService);

  private temporizador?: ReturnType<typeof setTimeout>;
  private inicioX = 0;
  private inicioY = 0;

  constructor() {
    addIcons({
      carSportOutline,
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
    return this.favoritos.esFavorito(this.parqueo().id);
  }

  cambiarFavorito(): Promise<void> {
    return cambiarFavoritoConAviso(
      this.favoritos,
      this.toastCtrl,
      this.parqueo().id,
      this.anclaAviso(),
    );
  }

  private async abrirOpciones() {
    this.temporizador = undefined;
    const parqueo = this.parqueo();
    const distancia = textoDistanciaA(parqueo, this.ubicacion.posicion()?.coordenadas);
    const hoja = await this.actionSheetCtrl.create({
      header: parqueo.nombre,
      subHeader: distancia ? `${parqueo.tipo} · ${distancia}` : parqueo.tipo,
      cssClass: 'hoja-movird',
      buttons: [
        {
          text: 'Ver en el mapa',
          icon: 'map-outline',
          handler: () => {
            this.router.navigate(['/mapa'], { queryParams: { id: parqueo.id } });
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
                  void abrirEnviarParqueo(this.modalCtrl, parqueo);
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
