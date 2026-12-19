import { Signal, effect, signal } from '@angular/core';

// La hora en milisegundos, renovada cada segundo mientras `activo()` sea true. Sirve para
// "hace 3 s": sin esto el texto se quedaría igual hasta que llegue otra posición.
// Debe llamarse dentro de un constructor (usa effect)
export function ahoraCadaSegundo(activo: () => boolean): Signal<number> {
  const ahora = signal(Date.now());
  effect((alLimpiar) => {
    if (!activo()) {
      return;
    }
    ahora.set(Date.now());
    const id = setInterval(() => ahora.set(Date.now()), 1000);
    alLimpiar(() => clearInterval(id));
  });
  return ahora.asReadonly();
}
