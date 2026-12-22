import { Injectable, inject } from '@angular/core';
import { MovimientoService } from './movimiento.service';
import { DialogoPermisosService } from './dialogo-permisos.service';

@Injectable({ providedIn: 'root' })
export class SolicitudMovimientoService {
  private dialogo = inject(DialogoPermisosService);
  private movimiento = inject(MovimientoService);

  async activar(escuchar = true): Promise<boolean> {
    // WebKit necesita la pulsación original para consultar el permiso. No abre el listener aún.
    return this.movimiento.activar(escuchar, () => this.dialogo.confirmar('movimiento'));
  }
}
