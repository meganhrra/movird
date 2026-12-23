import { Signal, computed, effect, inject, signal } from '@angular/core';
import { LecturaMovimiento, MovimientoService } from '../services/movimiento.service';

// El acelerómetro da decenas de lecturas por segundo. Esto deja una cada `ms`, para que los
// números se puedan leer. Debe llamarse dentro de un constructor (usa inject y effect)
export function lecturaCada(ms: number, visible: () => boolean): Signal<LecturaMovimiento | null> {
  const movimiento = inject(MovimientoService);
  const mostrada = signal<LecturaMovimiento | null>(null);
  const hayLectura = computed(() => mostrada() !== null);
  effect((limpiar) => {
    if (!visible() || !movimiento.activo()) {
      mostrada.set(null);
      return;
    }

    // Publica la primera lectura en cuanto llegue y deja de observar el flujo de alta frecuencia.
    if (!hayLectura()) {
      const primera = movimiento.lectura();
      if (primera) mostrada.set(primera);
      return;
    }

    const intervalo = setInterval(() => mostrada.set(movimiento.lectura()), ms);
    limpiar(() => clearInterval(intervalo));
  });
  return mostrada.asReadonly();
}
