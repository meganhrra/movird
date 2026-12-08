import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { estadoHorario } from '../../data/formato-parqueo';
import { Parqueo } from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';

// El estado siempre se dice con palabras, no solo con el color
@Component({
  selector: 'app-horario-parqueo',
  standalone: true,
  template: `
    <span class="estado" [class.cerrado]="!horario().abierto">
      {{ horario().abierto ? 'Abierto' : 'Cerrado' }}
    </span>
    {{ horario().detalle }}
  `,
  styleUrls: ['./horario-parqueo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HorarioParqueoComponent {
  readonly parqueo = input.required<Parqueo>();

  private reloj = inject(RelojService);

  protected horario = computed(() => estadoHorario(this.parqueo(), this.reloj.ahora()));
}
