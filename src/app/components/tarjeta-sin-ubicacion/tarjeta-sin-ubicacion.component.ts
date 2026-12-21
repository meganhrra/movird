import { Component, computed, inject } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { locateOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import { UbicacionService } from '../../services/ubicacion.service';
import { PROBLEMAS_UBICACION } from '../problema-ubicacion/problema-ubicacion.component';

// Tarjeta de Inicio y de las listas mientras no se sabe dónde está la persona: sin ubicación
// no hay distancias, y en vez de inventarlas se explica cómo tenerlas
@Component({
  selector: 'app-tarjeta-sin-ubicacion',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './tarjeta-sin-ubicacion.component.html',
  styleUrls: ['./tarjeta-sin-ubicacion.component.scss'],
})
export class TarjetaSinUbicacionComponent {
  protected ubicacion = inject(UbicacionService);
  private nav = inject(NavController);

  protected readonly buscando = computed(() => this.ubicacion.estado() === 'buscando');
  // Los problemas se anuncian al lector de pantalla; la invitación a activarla, no
  protected readonly problema = computed(() => this.ubicacion.estado() in PROBLEMAS_UBICACION);

  // Antes de pedir la ubicación (inactivo) y en cada problema
  protected readonly texto = computed(
    () =>
      PROBLEMAS_UBICACION[this.ubicacion.estado()] ?? {
        titulo: 'Activa tu ubicación',
        ayuda: 'Así ves qué tan lejos queda cada parqueo.',
        accion: 'configuracion' as const,
      },
  );

  protected readonly boton = computed(() =>
    this.texto().accion === 'reintentar' ? 'Intentar de nuevo' : 'Configuración',
  );

  constructor() {
    addIcons({ locateOutline, refreshOutline, settingsOutline });
  }

  protected accion() {
    if (this.texto().accion === 'configuracion') {
      void this.nav.navigateForward('/configuracion', { queryParams: { acceso: 'ubicacion' } });
    } else {
      void this.ubicacion.pedir();
    }
  }
}
