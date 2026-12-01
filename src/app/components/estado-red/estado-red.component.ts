import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import type { ConnectionType } from '@capacitor/network';
import { NetworkService } from '../../services/network.service';
import { SincronizacionService } from '../../services/sincronizacion.service';

// Nombre que ve el usuario para cada tipo de conexión que reporta Capacitor
const NOMBRE_CONEXION: Partial<Record<ConnectionType, string>> = {
  wifi: 'WiFi',
  cellular: 'Datos móviles',
};

export const DURACION_EN_LINEA_MS = 5000;
// "En línea" se deja ver al menos este tiempo antes de pasar a "Datos sincronizados"
export const MINIMO_EN_LINEA_MS = 2000;
export const DURACION_SINCRONIZADO_MS = 3000;

@Component({
  selector: 'app-estado-red',
  templateUrl: './estado-red.component.html',
  styleUrls: ['./estado-red.component.scss'],
  standalone: false,
})
export class EstadoRedComponent {
  private networkService = inject(NetworkService);
  private sincronizacion = inject(SincronizacionService);

  conectado = this.networkService.conectado;
  visible = signal(false);
  private sincronizado = signal(false);

  // Al depender de signals, el texto cambia en cuanto el servicio recibe el aviso de la red
  texto = computed(() => {
    if (!this.conectado()) {
      return 'Sin conexión';
    }
    if (this.sincronizado()) {
      return 'Datos sincronizados ✓';
    }
    const tipo = NOMBRE_CONEXION[this.networkService.tipoConexion()] ?? 'Conexión disponible';
    return `En línea · ${tipo}`;
  });

  private temporizador?: ReturnType<typeof setTimeout>;
  private enLineaDesde = 0;

  constructor() {
    // Un solo mensaje a la vez, en el mismo lugar: "Sin conexión" se queda fijo; al reconectar
    // se ve "En línea" un momento y, si se enviaron datos pendientes, "Datos sincronizados".
    // Si la app abre con internet no se muestra nada, porque no hay nada que avisar.
    let estabaConectado: boolean | undefined;
    effect(() => {
      const conectado = this.conectado();
      clearTimeout(this.temporizador);
      this.sincronizado.set(false);

      if (!conectado) {
        this.visible.set(true);
      } else if (estabaConectado === false) {
        this.visible.set(true);
        this.enLineaDesde = Date.now();
        this.temporizador = setTimeout(() => this.visible.set(false), DURACION_EN_LINEA_MS);
      } else {
        this.visible.set(false);
      }
      estabaConectado = conectado;
    });

    // Solo avisa de las sincronizaciones que ocurren mientras esta pantalla existe
    let ultimaVista = untracked(this.sincronizacion.ultimaSincronizacion);
    effect(() => {
      const momento = this.sincronizacion.ultimaSincronizacion();
      if (momento === null || momento === ultimaVista) {
        return;
      }
      ultimaVista = momento;
      untracked(() => this.mostrarSincronizado());
    });

    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }

  private mostrarSincronizado() {
    if (!this.conectado()) {
      return;
    }
    clearTimeout(this.temporizador);
    const mostrandoEnLinea = this.visible() && !this.sincronizado();
    const espera = mostrandoEnLinea
      ? Math.max(0, MINIMO_EN_LINEA_MS - (Date.now() - this.enLineaDesde))
      : 0;

    this.temporizador = setTimeout(() => {
      this.sincronizado.set(true);
      this.visible.set(true);
      this.temporizador = setTimeout(() => this.visible.set(false), DURACION_SINCRONIZADO_MS);
    }, espera);
  }
}
