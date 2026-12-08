import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';

@Component({
  selector: 'app-estado-vacio',
  standalone: true,
  imports: [IonicModule],
  template: `
    @if (icono(); as nombre) {
      <span class="icono"><ion-icon aria-hidden="true" [name]="nombre"></ion-icon></span>
    }
    <h2>{{ titulo() }}</h2>
    <p>{{ texto() }}</p>
    <ng-content></ng-content>
  `,
  styleUrls: ['./estado-vacio.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoVacioComponent {
  // Sin ícono cuando el aviso va dentro de una tarjeta pequeña, como en la vista de mapa
  readonly icono = input<string>();
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
}
