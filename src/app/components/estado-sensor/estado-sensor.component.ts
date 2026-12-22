import { Component, inject, input } from '@angular/core';
import { MovimientoService } from '../../services/movimiento.service';

// La misma etiqueta en Tu ubicación y en la ventanita del mapa
@Component({
  selector: 'app-estado-sensor',
  standalone: true,
  template: `
    <span
      class="estado-sensor"
      [class.sensor-activo]="movimiento.activo() && conDatos()"
      [class.esperando]="movimiento.activo() && !conDatos()"
      role="status"
    >
      @if (movimiento.solicitando()) {
        Activando…
      } @else if (movimiento.activo()) {
        {{ conDatos() ? 'Activo' : 'Esperando' }}
      } @else {
        Inactivo
      }
    </span>
  `,
  styleUrls: ['./estado-sensor.component.scss'],
})
export class EstadoSensorComponent {
  readonly conDatos = input(false);
  protected movimiento = inject(MovimientoService);
}
