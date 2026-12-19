import { Component, inject } from '@angular/core';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  heartOutline,
  homeOutline,
  locateOutline,
  mapOutline,
  shareSocialOutline,
} from 'ionicons/icons';
import { BluetoothService } from './services/bluetooth.service';

interface MenuPage {
  title: string;
  url: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  private bluetooth = inject(BluetoothService);

  protected readonly appPages: MenuPage[] = [
    { title: 'Inicio', url: '/inicio', icon: 'home' },
    { title: 'Mapa', url: '/mapa', icon: 'map' },
    { title: 'Favoritos', url: '/favoritos', icon: 'heart' },
    { title: 'Tu ubicación', url: '/tu-ubicacion', icon: 'locate' },
    // Compartir por Bluetooth no existe en el navegador
    ...(this.bluetooth.disponible
      ? [{ title: 'Compartir', url: '/compartir', icon: 'share-social' }]
      : []),
  ];

  constructor() {
    addIcons({
      closeOutline,
      heartOutline,
      homeOutline,
      locateOutline,
      mapOutline,
      shareSocialOutline,
    });
  }
}
