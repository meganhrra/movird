import { Provider, signal } from '@angular/core';
import type { ConnectionType } from '@capacitor/network';
import { NetworkService } from '../services/network.service';

// Permite decidir en cada prueba si hay conexión, sin depender de la red de la computadora
export class RedFalsa {
  readonly conectado = signal(true);
  readonly tipoConexion = signal<ConnectionType>('wifi');
}

export function proveerRedFalsa(): Provider {
  return { provide: NetworkService, useClass: RedFalsa };
}
