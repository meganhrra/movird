import { Component, computed, inject, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { alertCircleOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import { BluetoothService } from '../../services/bluetooth.service';
import type { EstadoUbicacion } from '../../services/ubicacion.service';

// Qué hace el botón principal de cada problema
export type AccionProblema = 'abrir-ajustes' | 'activar' | 'reintentar';

export interface TextoProblema {
  titulo: string;
  ayuda: string;
  accion: AccionProblema;
}

// Estados que la persona puede resolver; Tu ubicación, el Mapa y la tarjeta los muestran igual
export const PROBLEMAS_UBICACION: Partial<Record<EstadoUbicacion, TextoProblema>> = {
  'sin-permiso': {
    titulo: 'MoviRD necesita permiso para ver tu ubicación',
    ayuda: 'Solo se usa para mostrarte qué tan lejos queda cada parqueo. MoviRD no la guarda.',
    accion: 'abrir-ajustes',
  },
  apagada: {
    titulo: 'La ubicación está apagada',
    ayuda: 'Actívala para ver los parqueos cerca de ti.',
    accion: 'activar',
  },
  'sin-senal': {
    titulo: 'No pudimos encontrar tu ubicación',
    ayuda: 'Sal a un lugar abierto, con vista al cielo, e inténtalo otra vez.',
    accion: 'reintentar',
  },
  error: {
    titulo: 'No pudimos obtener tu ubicación',
    ayuda: 'Algo salió mal. Inténtalo otra vez.',
    accion: 'reintentar',
  },
};

export function esProblemaUbicacion(estado: EstadoUbicacion): boolean {
  return estado in PROBLEMAS_UBICACION;
}

@Component({
  selector: 'app-problema-ubicacion',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './problema-ubicacion.component.html',
  styleUrls: ['./problema-ubicacion.component.scss'],
})
export class ProblemaUbicacionComponent {
  readonly estado = input.required<EstadoUbicacion>();
  // "Activar" e "Intentar de nuevo" hacen lo mismo: volver a pedir la ubicación
  readonly reintentar = output<void>();
  readonly problema = computed(() => PROBLEMAS_UBICACION[this.estado()]);

  protected bluetooth = inject(BluetoothService);

  constructor() {
    addIcons({ alertCircleOutline, refreshOutline, settingsOutline });
  }

  // El plugin de Bluetooth ya sabe abrir los ajustes de la app; en el navegador no existen
  protected abrirAjustes() {
    void this.bluetooth.abrirPermisos();
  }
}
