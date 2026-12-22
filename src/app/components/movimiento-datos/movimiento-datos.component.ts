import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { pulseOutline, refreshOutline, chevronForwardOutline } from 'ionicons/icons';
import { LecturaMovimiento, MovimientoService } from '../../services/movimiento.service';

const CADA_LECTURA_VISIBLE_MS = 3000;

@Component({
  selector: 'app-movimiento-datos',
  standalone: true,
  imports: [IonicModule, DecimalPipe],
  templateUrl: './movimiento-datos.component.html',
  styleUrls: ['./movimiento-datos.component.scss'],
})
export class MovimientoDatosComponent {
  readonly visible = input(false);
  readonly gestionar = output<void>();
  protected movimiento = inject(MovimientoService);

  // Las sacudidas se detectan con todas las muestras del acelerómetro. La tarjeta toma una
  // instantánea cada tres segundos para que los números se puedan leer con tranquilidad.
  protected lecturaMostrada = signal<LecturaMovimiento | null>(null);
  private hayLecturaMostrada = computed(() => this.lecturaMostrada() !== null);
  protected intensidadMostrada = computed(() => {
    const lectura = this.lecturaMostrada();
    return lectura ? Math.hypot(lectura.x, lectura.y, lectura.z) : null;
  });

  constructor() {
    addIcons({ pulseOutline, refreshOutline, chevronForwardOutline });
    effect((limpiar) => {
      if (!this.visible() || !this.movimiento.activo()) {
        this.lecturaMostrada.set(null);
        return;
      }

      // Publica la primera lectura en cuanto llegue y deja de observar el flujo de alta frecuencia.
      if (!this.hayLecturaMostrada()) {
        const primera = this.movimiento.lectura();
        if (primera) this.lecturaMostrada.set(primera);
        return;
      }

      const intervalo = setInterval(() => {
        const lectura = this.movimiento.lectura();
        if (lectura && this.visible() && this.movimiento.activo()) {
          this.lecturaMostrada.set(lectura);
        }
      }, CADA_LECTURA_VISIBLE_MS);
      limpiar(() => clearInterval(intervalo));
    });
  }
}
