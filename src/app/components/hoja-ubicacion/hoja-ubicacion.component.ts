import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import {
  textoCoordenada,
  textoEstadoUbicacion,
  textoPrecision,
  textoPrecisionEnPalabras,
} from '../../data/formato-ubicacion';
import { UbicacionService } from '../../services/ubicacion.service';
import { ahoraCadaSegundo } from '../../shared/ahora-cada-segundo';

// Hoja que sube al tocar el punto azul del Mapa: latitud, longitud y precisión, en vivo
@Component({
  selector: 'app-hoja-ubicacion',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './hoja-ubicacion.component.html',
  styleUrls: ['./hoja-ubicacion.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HojaUbicacionComponent {
  readonly abierta = input.required<boolean>();
  readonly cerrar = output<void>();

  protected ubicacion = inject(UbicacionService);
  private router = inject(Router);

  private ahora = ahoraCadaSegundo(() => this.abierta());

  protected readonly posicion = this.ubicacion.posicion;
  protected readonly latitud = computed(() => this.texto('lat'));
  protected readonly longitud = computed(() => this.texto('lng'));
  protected readonly precision = computed(() => textoPrecision(this.posicion()?.precision ?? 0));
  protected readonly enPalabras = computed(() =>
    textoPrecisionEnPalabras(this.posicion()?.precision ?? 0),
  );
  protected readonly estadoTexto = computed(() =>
    textoEstadoUbicacion(
      this.ubicacion.estado(),
      this.ubicacion.precisionBaja(),
      this.posicion()?.hora ?? null,
      this.ahora(),
    ),
  );

  constructor() {
    // En una hoja el rastreo sigue mientras está abierta y se detiene al cerrarla o destruirla
    effect((alLimpiar) => {
      if (this.abierta()) {
        alLimpiar(this.ubicacion.seguir());
      }
    });
  }

  protected verMas() {
    this.cerrar.emit();
    void this.router.navigate(['/tu-ubicacion']);
  }

  private texto(eje: 'lat' | 'lng'): string {
    const posicion = this.posicion();
    return posicion ? textoCoordenada(posicion.coordenadas[eje], eje) : '—';
  }
}
