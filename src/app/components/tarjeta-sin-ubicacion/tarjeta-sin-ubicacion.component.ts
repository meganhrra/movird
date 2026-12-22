import { Component, computed, inject, input } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { locateOutline } from 'ionicons/icons';
import { UbicacionService, sinAccesoAUbicacion } from '../../services/ubicacion.service';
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
  readonly paraOpciones = input(false);
  protected ubicacion = inject(UbicacionService);
  private nav = inject(NavController);

  protected readonly opcionesBloqueadas = computed(
    () => this.paraOpciones() && sinAccesoAUbicacion(this.ubicacion.estado()),
  );
  protected readonly buscando = computed(() => this.ubicacion.estado() === 'buscando');

  // Antes de pedir la ubicación (inactivo) y en cada problema
  protected readonly texto = computed(() =>
    this.opcionesBloqueadas()
      ? {
          titulo: 'Servicios de ubicación desactivados',
          ayuda: 'Actívalos para mostrarte parqueos cerca de ti.',
          accion: 'configuracion' as const,
        }
      : (PROBLEMAS_UBICACION[this.ubicacion.estado()] ?? {
          titulo: 'Activa tu ubicación',
          ayuda: 'Así ves qué tan lejos queda cada parqueo. MoviRD no la guarda.',
          accion: 'configuracion' as const,
        }),
  );

  protected readonly boton = computed(() => {
    if (this.opcionesBloqueadas()) return 'Activar ubicación';
    return this.texto().accion === 'reintentar' ? 'Intentar de nuevo' : 'Configuración';
  });

  constructor() {
    addIcons({ locateOutline });
  }

  protected accion() {
    if (this.texto().accion === 'configuracion') {
      void this.nav.navigateForward('/configuracion', { queryParams: { acceso: 'ubicacion' } });
    } else {
      void this.ubicacion.pedir();
    }
  }
}
