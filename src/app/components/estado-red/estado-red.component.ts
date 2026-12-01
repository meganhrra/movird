import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import type { ConnectionType } from '@capacitor/network';
import { NetworkService } from '../../services/network.service';

// Nombre que ve el usuario para cada tipo de conexión que reporta Capacitor
const NOMBRE_CONEXION: Partial<Record<ConnectionType, string>> = {
  wifi: 'WiFi',
  cellular: 'Datos móviles',
};

export const DURACION_EN_LINEA_MS = 5000;

@Component({
  selector: 'app-estado-red',
  templateUrl: './estado-red.component.html',
  styleUrls: ['./estado-red.component.scss'],
  standalone: false,
})
export class EstadoRedComponent {
  private networkService = inject(NetworkService);

  conectado = this.networkService.conectado;
  visible = signal(false);

  // Al depender de signals, el texto cambia en cuanto el servicio recibe el aviso de la red
  texto = computed(() => {
    if (!this.conectado()) {
      return 'Sin conexión';
    }
    const tipo = NOMBRE_CONEXION[this.networkService.tipoConexion()] ?? 'Conexión disponible';
    return `En línea · ${tipo}`;
  });

  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    // "Sin conexión" se queda fijo; "En línea" solo se muestra un momento al reconectar.
    // Si la app abre con internet no se muestra nada, porque no hay nada que avisar.
    let estabaConectado: boolean | undefined;
    effect(() => {
      const conectado = this.conectado();
      clearTimeout(this.temporizador);

      if (!conectado) {
        this.visible.set(true);
      } else if (estabaConectado === false) {
        this.visible.set(true);
        this.temporizador = setTimeout(() => this.visible.set(false), DURACION_EN_LINEA_MS);
      } else {
        this.visible.set(false);
      }
      estabaConectado = conectado;
    });

    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }
}
