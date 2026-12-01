import { Component, inject } from '@angular/core';
import { RefresherCustomEvent, ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { chevronDownCircle, trashOutline } from 'ionicons/icons';
import { Parqueo } from '../../data/parqueos';
import { FavoritosService } from '../../services/favoritos.service';
import { MENSAJE_SIN_CONEXION } from '../../services/sincronizacion.service';

@Component({
  selector: 'app-favoritos',
  templateUrl: './favoritos.page.html',
  styleUrls: ['./favoritos.page.scss'],
  standalone: false,
})
export class FavoritosPage {
  private toastCtrl = inject(ToastController);
  private favoritosService = inject(FavoritosService);

  favoritos = this.favoritosService.lista;

  constructor() {
    addIcons({ chevronDownCircle, trashOutline });
  }

  async quitarFavorito(parqueo: Parqueo) {
    const { sinConexion } = await this.favoritosService.cambiar(parqueo.id, false);

    const aviso = await this.toastCtrl.create({
      message: sinConexion ? MENSAJE_SIN_CONEXION : `${parqueo.nombre} se quitó de favoritos`,
      duration: 3000,
      position: 'bottom',
      buttons: [
        {
          text: 'Deshacer',
          handler: () => {
            void this.favoritosService.cambiar(parqueo.id, true);
          },
        },
      ],
    });
    await aviso.present();
  }

  actualizarFavoritos(event: RefresherCustomEvent) {
    setTimeout(() => event.target.complete(), 800);
  }
}
