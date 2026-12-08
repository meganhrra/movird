import { ToastController } from '@ionic/angular/lazy';
import { FavoritosService } from '../services/favoritos.service';
import { MENSAJE_SIN_CONEXION } from '../services/sincronizacion.service';

export async function cambiarFavoritoConAviso(
  favoritos: FavoritosService,
  toastCtrl: ToastController,
  id: number,
  // Id de un botón flotante de la pantalla, para que el aviso salga encima y no lo tape
  anclaAviso?: string,
): Promise<void> {
  const favorito = !favoritos.esFavorito(id);
  const { sinConexion } = await favoritos.cambiar(id, favorito);

  const accion = favorito ? 'Guardado en favoritos' : 'Quitado de favoritos';
  const aviso = await toastCtrl.create({
    message: sinConexion ? MENSAJE_SIN_CONEXION : accion,
    duration: sinConexion ? 3000 : 1500,
    position: 'bottom',
    positionAnchor: anclaAviso,
  });
  await aviso.present();
}
