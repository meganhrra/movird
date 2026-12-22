import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { AlmacenamientoService } from './almacenamiento.service';

// Todo lo que MoviRD guarda en localStorage empieza así
const PREFIJO = 'movird.';
const CLAVE_INVITADO = PREFIJO + 'invitado';

// Carga la app otra vez desde la bienvenida: así ningún servicio se queda con datos en memoria
export const REINICIAR_APP = new InjectionToken<() => void>('REINICIAR_APP', {
  providedIn: 'root',
  factory: () => () => window.location.replace('/'),
});

function leerInvitado(): boolean {
  try {
    return localStorage.getItem(CLAVE_INVITADO) === 'true';
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly almacenamiento = inject(AlmacenamientoService);
  private readonly reiniciarApp = inject(REINICIAR_APP);
  private readonly _invitado = signal(leerInvitado());
  readonly invitado = this._invitado.asReadonly();
  readonly puedeEntrar = this.invitado;

  explorar(): void {
    this._invitado.set(true);
    try {
      localStorage.setItem(CLAVE_INVITADO, 'true');
    } catch {
      // La elección sigue disponible en memoria durante esta sesión.
    }
  }

  // Deja la app como la primera vez. Lo que ya se envió a Firebase no se toca
  async salir(): Promise<void> {
    await this.almacenamiento.borrarTodo();
    for (const clave of Object.keys(localStorage)) {
      if (clave.startsWith(PREFIJO)) localStorage.removeItem(clave);
    }
    this._invitado.set(false);
    this.reiniciarApp();
  }
}
