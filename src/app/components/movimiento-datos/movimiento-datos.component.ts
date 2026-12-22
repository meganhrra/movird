import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { pulseOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import { MovimientoService } from '../../services/movimiento.service';
import { EstadoSensorComponent } from '../estado-sensor/estado-sensor.component';
import { lecturaCada } from '../../shared/lectura-cada';

const CADA_LECTURA_VISIBLE_MS = 3000;

@Component({
  selector: 'app-movimiento-datos',
  standalone: true,
  imports: [IonicModule, DecimalPipe, EstadoSensorComponent],
  templateUrl: './movimiento-datos.component.html',
  styleUrls: ['./movimiento-datos.component.scss'],
})
export class MovimientoDatosComponent {
  readonly visible = input(false);
  readonly gestionar = output<void>();
  protected movimiento = inject(MovimientoService);

  protected lecturaMostrada = lecturaCada(CADA_LECTURA_VISIBLE_MS, this.visible);
  protected intensidadMostrada = computed(() => {
    const lectura = this.lecturaMostrada();
    return lectura ? Math.hypot(lectura.x, lectura.y, lectura.z) : null;
  });

  constructor() {
    addIcons({ pulseOutline, refreshOutline, settingsOutline });
  }
}
