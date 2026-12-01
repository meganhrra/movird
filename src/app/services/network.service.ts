import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Network, type ConnectionStatus, type ConnectionType } from '@capacitor/network';

// Lo que la app necesita del plugin de red
export interface PluginRed {
  estadoActual(): Promise<ConnectionStatus>;
  escucharCambios(listener: (estado: ConnectionStatus) => void): Promise<PluginListenerHandle>;
}

// En la app usa el plugin real; las pruebas lo reemplazan por uno simulado.
// Se envuelve en un objeto simple porque el plugin de Capacitor responde a cualquier
// nombre de método, y Angular intentaría llamarle ngOnDestroy() al cerrarse.
export const PLUGIN_RED = new InjectionToken<PluginRed>('PLUGIN_RED', {
  providedIn: 'root',
  factory: (): PluginRed => ({
    estadoActual: () => Network.getStatus(),
    escucharCambios: (listener) => Network.addListener('networkStatusChange', listener),
  }),
});

@Injectable({
  providedIn: 'root',
})
export class NetworkService {
  private plugin = inject(PLUGIN_RED);

  // Solo este servicio cambia el estado; el resto de la app lo lee con asReadonly()
  private _conectado = signal(true);
  private _tipoConexion = signal<ConnectionType>('unknown');

  readonly conectado = this._conectado.asReadonly();
  readonly tipoConexion = this._tipoConexion.asReadonly();

  constructor() {
    // El listener solo avisa cuando la red cambia; getStatus() da el estado al abrir la app
    this.plugin.estadoActual().then((estado) => this.actualizar(estado));
    this.plugin.escucharCambios((estado) => this.actualizar(estado));
  }

  private actualizar(estado: ConnectionStatus) {
    this._conectado.set(estado.connected);
    this._tipoConexion.set(estado.connectionType);
  }
}
