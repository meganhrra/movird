import { Component, input, output } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { locationSharp } from 'ionicons/icons';
import type { Parqueo } from '../../data/parqueos';
import { DistanciaPipe } from '../../shared/distancia.pipe';

// Lo que sale debajo del buscador al escribir en un mapa (Mapa y Resultados)
@Component({
  selector: 'app-sugerencias-parqueos',
  standalone: true,
  imports: [IonicModule, DistanciaPipe],
  templateUrl: './sugerencias-parqueos.component.html',
  styleUrls: ['./sugerencias-parqueos.component.scss'],
})
export class SugerenciasParqueosComponent {
  readonly parqueos = input.required<Parqueo[]>();
  readonly elegir = output<Parqueo>();

  constructor() {
    addIcons({ locationSharp });
  }
}
