import { Component, computed, input, output } from '@angular/core';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  checkmarkCircle,
  chevronForwardOutline,
  mapOutline,
} from 'ionicons/icons';
import { textoMetros, textoPrecio } from '../../../data/formato-parqueo';
import { RADIO_LLEGADA_M } from '../../../data/navegacion';
import { Parqueo } from '../../../data/parqueos';

// Lo que va en la hoja de Siguiendo al llegar: primero la pregunta y, si no había espacio,
// otros parqueos cerca
@Component({
  selector: 'app-llegaste',
  templateUrl: './llegaste.component.html',
  styleUrls: ['./llegaste.component.scss'],
  standalone: false,
})
export class LlegasteComponent {
  readonly parqueo = input.required<Parqueo>();
  readonly fase = input.required<'pregunta' | 'otros'>();
  readonly cercanos = input<{ parqueo: Parqueo; metros: number }[]>([]);

  readonly respuesta = output<boolean>();
  readonly abrir = output<Parqueo>();
  readonly verMapa = output<void>();
  readonly terminar = output<void>();

  readonly radio = RADIO_LLEGADA_M;

  readonly filas = computed(() =>
    this.cercanos().map(({ parqueo, metros }) => ({
      parqueo,
      datos: `${parqueo.tipo} · ${textoMetros(metros)} · ${textoPrecio(parqueo)} por hora`,
    })),
  );

  constructor() {
    addIcons({ carSportOutline, checkmarkCircle, chevronForwardOutline, mapOutline });
  }
}
