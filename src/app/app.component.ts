import { Component } from '@angular/core';
import { addIcons } from 'ionicons';
import { closeOutline, heartOutline, homeOutline, mapOutline } from 'ionicons/icons';
import { NetworkService } from './services/network.service';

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
    connected = true;
    
  protected readonly appPages: MenuPage[] = [
    { title: 'Inicio', url: '/inicio', icon: 'home' },
    { title: 'Mapa', url: '/mapa', icon: 'map' },
    { title: 'Favoritos', url: '/favoritos', icon: 'heart' },
  ];

  constructor(private networkService: NetworkService) {
  addIcons({ closeOutline, heartOutline, homeOutline, mapOutline });

  this.networkService.connected$.subscribe((connected) => {
    this.connected = connected;
  });
}
}
