import { DOCUMENT, Injectable, OnDestroy, inject, signal } from '@angular/core';

// Hora actual, renovada cada minuto, para que "Abierto" y "Cerrado" cambien solos
@Injectable({ providedIn: 'root' })
export class RelojService implements OnDestroy {
  readonly ahora = signal(new Date());

  private document = inject(DOCUMENT);
  private temporizador?: ReturnType<typeof setTimeout>;

  // En segundo plano el sistema pausa los temporizadores: al volver, la hora se pone al día
  private alVolver = () => {
    if (this.document.visibilityState === 'visible') {
      this.ahora.set(new Date());
      this.programar();
    }
  };

  constructor() {
    this.programar();
    this.document.addEventListener('visibilitychange', this.alVolver);
  }

  ngOnDestroy() {
    clearTimeout(this.temporizador);
    this.document.removeEventListener('visibilitychange', this.alVolver);
  }

  // Se alinea con el cambio de minuto para no mostrar la hora vieja casi un minuto entero
  private programar() {
    clearTimeout(this.temporizador);
    const hastaElMinuto = 60_000 - (Date.now() % 60_000);
    this.temporizador = setTimeout(() => {
      this.ahora.set(new Date());
      this.programar();
    }, hastaElMinuto);
  }
}
