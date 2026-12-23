import { Component, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { pulseOutline } from 'ionicons/icons';

@Component({
  selector: 'app-boton-sensor',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './boton-sensor.component.html',
  styleUrls: ['./boton-sensor.component.scss'],
})
export class BotonSensorComponent {
  readonly activo = input(false);
  readonly solicitando = input(false);
  readonly abierto = input(false);
  readonly etiqueta = input('Sensor de movimiento');
  readonly pulsar = output<void>();

  constructor() {
    addIcons({ pulseOutline });
  }
}
