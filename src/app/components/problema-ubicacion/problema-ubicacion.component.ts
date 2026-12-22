import { Component, computed, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { RouterLink } from '@angular/router';
import { addIcons } from 'ionicons';
import { alertCircleOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import type { EstadoUbicacion } from '../../services/ubicacion.service';

// Qué hace el botón principal de cada problema
export type AccionProblema = 'reintentar' | 'configuracion';

export interface TextoProblema {
  titulo: string;
  ayuda: string;
  accion: AccionProblema;
}

// Estados que la persona puede resolver; Tu ubicación, el Mapa y la tarjeta los muestran igual
export const PROBLEMAS_UBICACION: Partial<Record<EstadoUbicacion, TextoProblema>> = {
  desactivada: {
    titulo: 'La ubicación está desactivada en MoviRD',
    ayuda: 'Puedes permitir el acceso desde Configuración.',
    accion: 'configuracion',
  },
  'sin-permiso': {
    titulo: 'MoviRD necesita permiso para ver tu ubicación',
    ayuda: 'Solo se usa para mostrarte qué tan lejos queda cada parqueo. MoviRD no la guarda.',
    accion: 'configuracion',
  },
  apagada: {
    titulo: 'La ubicación está apagada',
    ayuda: 'Actívala para ver los parqueos cerca de ti.',
    accion: 'configuracion',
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
  imports: [IonicModule, RouterLink],
  templateUrl: './problema-ubicacion.component.html',
  styleUrls: ['./problema-ubicacion.component.scss'],
})
export class ProblemaUbicacionComponent {
  readonly estado = input.required<EstadoUbicacion>();
  // Reintenta una lectura cuando el acceso ya está permitido.
  readonly reintentar = output<void>();
  readonly problema = computed(() => PROBLEMAS_UBICACION[this.estado()]);

  constructor() {
    addIcons({ alertCircleOutline, refreshOutline, settingsOutline });
  }
}
