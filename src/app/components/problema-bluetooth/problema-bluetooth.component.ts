import { Component, computed, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { alertCircleOutline, settingsOutline } from 'ionicons/icons';
import { type EstadoBluetooth } from '../../services/bluetooth.service';

// Estados que el usuario puede resolver; Enviar y Recibir los muestran igual
export const TITULOS_PROBLEMA: Partial<Record<EstadoBluetooth, string>> = {
  apagado: 'El Bluetooth está apagado',
  'sin-permiso': 'MoviRD necesita permiso para usar el Bluetooth',
  desactivado: 'El Bluetooth está desactivado en MoviRD',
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
  readonly configurar = output<'ubicacion' | 'bluetooth'>();
  readonly titulo = computed(() => TITULOS_PROBLEMA[this.estado()]);

  constructor() {
    addIcons({ alertCircleOutline, settingsOutline });
  }
}
