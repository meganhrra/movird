import { Injectable, signal } from '@angular/core';
import { Network, type ConnectionType } from '@capacitor/network';

@Injectable({
  providedIn: 'root',
})
export class NetworkService {
  conectado = signal(true);
  tipoConexion = signal<ConnectionType>('unknown');

  constructor() {
    Network.getStatus().then((status) => {
      this.conectado.set(status.connected);
      this.tipoConexion.set(status.connectionType);
    });

    Network.addListener('networkStatusChange', (status) => {
      this.conectado.set(status.connected);
      this.tipoConexion.set(status.connectionType);
    });
  }
}
