import { Injectable, inject, signal } from '@angular/core';
import { AlertController } from '@ionic/angular/lazy';
import { CONFIRMACIONES, DialogoPermisosService } from './dialogo-permisos.service';
import { SolicitudMovimientoService } from './solicitud-movimiento.service';
import { PreferenciasPermisosService } from './preferencias-permisos.service';
import { UbicacionService } from './ubicacion.service';
import { MovimientoService } from './movimiento.service';
import { BluetoothService } from './bluetooth.service';
import { SesionService } from './sesion.service';

const CLAVE_ACCESOS = 'movird.accesos-iniciales';

function leerAccesos(): Set<string> {
  try {
    const accesos = JSON.parse(localStorage.getItem(CLAVE_ACCESOS) ?? '[]');
    return new Set(
      Array.isArray(accesos) ? accesos.filter((valor) => typeof valor === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

@Injectable({ providedIn: 'root' })
export class PermisosInicialesService {
  private preferencias = inject(PreferenciasPermisosService);
  private ubicacion = inject(UbicacionService);
  private movimiento = inject(MovimientoService);
  private bluetooth = inject(BluetoothService);
  private alertas = inject(AlertController);
  private sesion = inject(SesionService);
  private dialogo = inject(DialogoPermisosService);
  private solicitudMovimiento = inject(SolicitudMovimientoService);
  private completados = leerAccesos();
  private preparado = false;
  private movimientoEntrada?: { acceso: string; solicitud: Promise<boolean> };
  readonly solicitando = signal(false);

  // Mantiene los recursos apagados hasta que la persona elija cómo entrar a MoviRD.
  preparar(): void {
    if (this.preferencias.bienvenidaCompleta() || this.preparado) return;
    this.preparado = true;
    void this.ubicacion.cambiarPermiso(false);
    void this.movimiento.desactivar();
  }

  pendiente(): boolean {
    const acceso = this.accesoActual();
    return !!acceso && !this.completados.has(acceso);
  }

  // Solo el gesto directo de explorar sin cuenta puede iniciar WebKit antes de navegar.
  // Las autorizaciones nativas se consultarán cuando Inicio esté completamente visible.
  iniciarMovimientoDesdeAcceso(): void {
    const acceso = this.accesoActual();
    if (
      !acceso ||
      !this.pendiente() ||
      this.solicitando() ||
      this.movimientoEntrada?.acceso === acceso
    )
      return;
    this.preparar();
    this.movimientoEntrada = { acceso, solicitud: this.movimiento.activar(false) };
  }

  // Inicio llama a este método cuando la transición ha terminado y la app está en primer plano.
  async solicitar(): Promise<void> {
    const acceso = this.accesoActual();
    if (!acceso || !this.pendiente() || this.solicitando()) return;
    this.preparar();
    this.solicitando.set(true);
    try {
      const entrada = this.movimientoEntrada;
      this.movimientoEntrada = undefined;
      const requiereGesto =
        this.movimiento.permisoPendiente() && navigator.userActivation?.isActive === false;
      if (entrada?.acceso === acceso) await entrada.solicitud;
      else if (!requiereGesto) await this.movimiento.activar(false);
      // Bluetooth no: se pide al compartir un parqueo, que es cuando hace falta
      await this.ubicacion.cambiarPermiso(true);
      if (this.movimiento.permisoPendiente() && !this.movimiento.permisoDenegado()) {
        await this.solicitarMovimientoConGesto();
      }
      // Un acceso rechazado sigue siendo una decisión válida. Se gestiona después en Configuración.
      this.preferencias.completarBienvenida();
      this.completados.add(acceso);
      try {
        localStorage.setItem(CLAVE_ACCESOS, JSON.stringify([...this.completados]));
      } catch {
        // La autorización sigue disponible en memoria durante esta sesión.
      }
    } finally {
      this.solicitando.set(false);
      if (this.ubicacion.permitida()) void this.ubicacion.revisar();
    }
  }

  private async solicitarMovimientoConGesto() {
    let solicitud: Promise<boolean> | undefined;
    const alerta = await this.alertas.create({
      header: CONFIRMACIONES.movimiento.titulo,
      message: CONFIRMACIONES.movimiento.mensaje,
      buttons: [
        { text: 'No permitir', role: 'cancel' },
        {
          text: 'Permitir',
          handler: () => {
            solicitud = this.movimiento.activar(false);
          },
        },
      ],
    });
    await alerta.present();
    await alerta.onDidDismiss();
    await solicitud;
  }

  private accesoActual(): string | null {
    return this.sesion.invitado() ? 'invitado' : null;
  }

  // El sistema no vuelve a preguntar lo que ya se permitió: pregunta MoviRD y vale lo que se
  // responda. El sensor va primero porque WebKit exige que salga de la pulsación
  async repetir(): Promise<void> {
    if (!this.accesoActual() || this.solicitando()) return;
    this.solicitando.set(true);
    try {
      if (!(await this.solicitudMovimiento.activar(false))) {
        this.preferencias.cambiar('movimiento', false);
      }
      await this.ubicacion.cambiarPermiso(await this.dialogo.confirmar('ubicacion'));
      await this.bluetooth.cambiarPermiso(await this.dialogo.confirmar('bluetooth'));
    } finally {
      this.solicitando.set(false);
    }
  }
}
