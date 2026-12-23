import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { settingsOutline } from 'ionicons/icons';
import { MovimientoService } from '../../services/movimiento.service';
import { EstadoSensorComponent } from '../estado-sensor/estado-sensor.component';
import { lecturaCada } from '../../shared/lectura-cada';

// Lo que mide el sensor, sin salir del mapa. Es la pareja de la ventanita del punto azul
@Component({
  selector: 'app-ventana-sensor',
  standalone: true,
  imports: [IonicModule, RouterLink, DecimalPipe, EstadoSensorComponent],
  templateUrl: './ventana-sensor.component.html',
  styleUrls: ['./ventana-sensor.component.scss'],
})
export class VentanaSensorComponent {
  readonly conVerMas = input(false);
  readonly verMas = output<void>();
  protected movimiento = inject(MovimientoService);

  protected lectura = lecturaCada(1000, () => true);
  protected ejes = computed(() => {
    const lectura = this.lectura();
    return [
      { nombre: 'X', valor: lectura?.x },
      { nombre: 'Y', valor: lectura?.y },
      { nombre: 'Z', valor: lectura?.z },
    ];
  });

  constructor() {
    addIcons({ settingsOutline });
  }
}
