import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  heartOutline,
  homeOutline,
  locateOutline,
  mapOutline,
  settingsOutline,
  shareSocialOutline,
} from 'ionicons/icons';
import { BluetoothService } from './services/bluetooth.service';
import { SesionService } from './services/sesion.service';

interface MenuPage {
  title: string;
  url: string;
  icon: string;
}

interface MenuSection {
  id: string;
  title?: string;
  pages: MenuPage[];
}

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  private bluetooth = inject(BluetoothService);
  protected sesion = inject(SesionService);
  private router = inject(Router);
  private url = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected menuDisponible = computed(
    () => this.sesion.puedeEntrar() && this.url().split(/[/?#]/)[1] !== 'bienvenida',
  );

  protected readonly menuSections: MenuSection[] = [
    {
      id: 'explora',
      title: 'Explora',
      pages: [
        { title: 'Inicio', url: '/inicio', icon: 'home' },
        { title: 'Mapa', url: '/mapa', icon: 'map' },
        { title: 'Tu ubicación', url: '/tu-ubicacion', icon: 'locate' },
        { title: 'Favoritos', url: '/favoritos', icon: 'heart' },
        ...(this.bluetooth.disponible
          ? [{ title: 'Compartir', url: '/compartir', icon: 'share-social' }]
          : []),
      ],
    },
    {
      id: 'configuracion',
      pages: [{ title: 'Configuración', url: '/configuracion', icon: 'settings' }],
    },
  ];

  constructor() {
    addIcons({
      closeOutline,
      heartOutline,
      homeOutline,
      locateOutline,
      mapOutline,
      settingsOutline,
      shareSocialOutline,
    });
  }
}
