import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonicModule, SegmentValue } from '@ionic/angular/lazy';
import { Filtros, hayFiltros } from '../../data/parqueos';

@Component({
  selector: 'app-hoja-filtros',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './hoja-filtros.component.html',
  styleUrls: ['./hoja-filtros.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HojaFiltrosComponent {
  readonly abierta = input.required<boolean>();
  readonly filtros = input.required<Filtros>();
  readonly cantidad = input.required<number>();
  // Un atajo que ya fija el tipo o "Abiertos ahora" no los vuelve a ofrecer aquí
  readonly mostrarTipo = input(true);
  readonly mostrarAbiertos = input(true);

  readonly cambiar = output<Partial<Filtros>>();
  readonly limpiar = output<void>();
  readonly cerrar = output<void>();

  protected hayFiltros = computed(() => hayFiltros(this.filtros()));

  protected elegirTipo(valor?: SegmentValue) {
    if (valor === 'todos' || valor === 'Público' || valor === 'Privado') {
      this.cambiar.emit({ tipo: valor });
    }
  }
}
