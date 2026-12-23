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

// Estados que la persona puede resolver. Todas las pantallas toman de aquí el texto
export const PROBLEMAS_UBICACION: Partial<Record<EstadoUbicacion, TextoProblema>> = {
  desactivada: {
    titulo: 'Ubicación desactivada',
    ayuda: 'Actívala para ver parqueos cercanos.',
    accion: 'configuracion',
  },
  'sin-permiso': {
    titulo: 'Falta el permiso de ubicación',
    ayuda: 'Solo se usa para mostrarte parqueos y guiarte. MoviRD no la guarda.',
    accion: 'configuracion',
  },
  apagada: {
    titulo: 'Ubicación apagada',
    ayuda: 'Enciéndela en los ajustes del teléfono.',
    accion: 'configuracion',
  },
  'sin-senal': {
    titulo: 'No pudimos encontrar tu ubicación',
    ayuda: 'Sal a un lugar abierto e inténtalo de nuevo.',
    accion: 'reintentar',
  },
  error: {
    titulo: 'Algo falló al buscar tu ubicación',
    ayuda: 'Espera un momento e inténtalo de nuevo.',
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
