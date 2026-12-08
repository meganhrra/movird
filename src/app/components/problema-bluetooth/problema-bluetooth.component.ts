import { Component, computed, inject, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { alertCircleOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import { BluetoothService, type EstadoBluetooth } from '../../services/bluetooth.service';

// Estados que el usuario puede resolver; Enviar y Recibir los muestran igual
export const TITULOS_PROBLEMA: Partial<Record<EstadoBluetooth, string>> = {
  apagado: 'El Bluetooth está apagado',
  'sin-permiso': 'MoviRD necesita permiso para usar el Bluetooth',
  'ubicacion-apagada': 'Activa la ubicación',
  'no-compatible': 'Este teléfono no puede compartir parqueos',
};

export function esProblemaBluetooth(estado: EstadoBluetooth): boolean {
  return estado in TITULOS_PROBLEMA;
}

@Component({
  selector: 'app-problema-bluetooth',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './problema-bluetooth.component.html',
  styleUrls: ['./problema-bluetooth.component.scss'],
})
export class ProblemaBluetoothComponent {
  readonly estado = input.required<EstadoBluetooth>();
  readonly reintentar = output<void>();
  readonly titulo = computed(() => TITULOS_PROBLEMA[this.estado()]);

  protected bluetooth = inject(BluetoothService);

  constructor() {
    addIcons({ alertCircleOutline, refreshOutline, settingsOutline });
  }
}
