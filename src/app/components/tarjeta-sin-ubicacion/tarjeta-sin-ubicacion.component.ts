import { Component, computed, inject } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { locateOutline } from 'ionicons/icons';
import { BluetoothService } from '../../services/bluetooth.service';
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
  private bluetooth = inject(BluetoothService);

  protected readonly buscando = computed(() => this.ubicacion.estado() === 'buscando');

  // Antes de pedir la ubicación (inactivo) y en cada problema
  protected readonly texto = computed(
    () =>
      PROBLEMAS_UBICACION[this.ubicacion.estado()] ?? {
        titulo: 'Activa tu ubicación',
        ayuda: 'Así ves qué tan lejos queda cada parqueo. MoviRD no la guarda.',
        accion: 'activar' as const,
      },
  );

  protected readonly boton = computed(() => {
    switch (this.texto().accion) {
      case 'abrir-ajustes':
        // En el navegador no hay ajustes que abrir
        return this.bluetooth.disponible ? 'Abrir ajustes' : null;
      case 'reintentar':
        return 'Intentar de nuevo';
      default:
        return 'Activar';
    }
  });

  constructor() {
    addIcons({ locateOutline });
  }

  protected accion() {
    if (this.texto().accion === 'abrir-ajustes') {
      void this.bluetooth.abrirPermisos();
    } else {
      void this.ubicacion.pedir();
    }
  }
}
