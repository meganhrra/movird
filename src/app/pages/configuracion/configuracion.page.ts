import { Component, DestroyRef, inject, signal } from '@angular/core';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AlertController, IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  bluetoothOutline,
  locateOutline,
  pulseOutline,
  settingsOutline,
  chevronForwardOutline,
  refreshOutline,
  logOutOutline,
} from 'ionicons/icons';
import { BluetoothService } from '../../services/bluetooth.service';
import { MovimientoService } from '../../services/movimiento.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { PermisosInicialesService } from '../../services/permisos-iniciales.service';
import { SesionService } from '../../services/sesion.service';
import { SolicitudMovimientoService } from '../../services/solicitud-movimiento.service';
import { AparienciaService } from '../../services/apariencia.service';
import { DialogoPermisosService, type Acceso } from '../../services/dialogo-permisos.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-configuracion',
  standalone: true,
  imports: [IonicModule],
  templateUrl: './configuracion.page.html',
  styleUrls: ['./configuracion.page.scss'],
})
export class ConfiguracionPage {
  protected ubicacion = inject(UbicacionService);
  protected bluetooth = inject(BluetoothService);
  protected movimiento = inject(MovimientoService);
  protected apariencia = inject(AparienciaService);
  protected permisos = inject(PermisosInicialesService);
  protected sesion = inject(SesionService);
  protected errorSalida = signal<string | null>(null);
  private solicitud = inject(SolicitudMovimientoService);
  private dialogo = inject(DialogoPermisosService);
  private alertas = inject(AlertController);
  private ruta = inject(ActivatedRoute);
  protected accesoSolicitado = signal<string | null>(null);
  private enPantalla = false;

  protected ocupado = signal(false);

  constructor() {
    addIcons({
      bluetoothOutline,
      locateOutline,
      pulseOutline,
      settingsOutline,
      chevronForwardOutline,
      refreshOutline,
      logOutOutline,
    });
    if (Capacitor.isNativePlatform()) {
      const escucha = App.addListener('appStateChange', ({ isActive }) => {
        if (isActive && this.enPantalla) void this.revisarPermisos();
      });
      inject(DestroyRef).onDestroy(() => {
        void escucha.then((handle) => handle.remove());
      });
    }
  }

  ionViewWillEnter() {
    this.enPantalla = true;
    this.accesoSolicitado.set(this.ruta.snapshot.queryParamMap.get('acceso'));
    if (Capacitor.isNativePlatform()) void this.revisarPermisos();
  }

  ionViewWillLeave() {
    this.enPantalla = false;
  }

  private async revisarPermisos() {
    if (this.ocupado() || this.permisos.solicitando()) return;
    this.ocupado.set(true);
    try {
      await Promise.all([this.ubicacion.revisarPermiso(), this.bluetooth.revisarPermiso()]);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async cambiar(acceso: Acceso, evento: CustomEvent<{ checked: boolean }>) {
    const control = evento.target as HTMLIonToggleElement;
    const permitido = evento.detail.checked;
    // El interruptor refleja el acceso efectivo mientras el usuario decide en el diálogo.
    control.checked = this.permitido(acceso);
    if (this.ocupado() || this.permisos.solicitando()) {
      return;
    }
    this.ocupado.set(true);
    try {
      await this.cambiarAcceso(acceso, permitido);
    } finally {
      control.checked = this.permitido(acceso);
      this.ocupado.set(false);
    }
  }

  protected async repetirPermisos() {
    if (this.ocupado() || this.permisos.solicitando()) return;
    this.ocupado.set(true);
    try {
      await this.permisos.repetir();
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async salir() {
    if (this.ocupado() || this.permisos.solicitando()) return;
    // Desde ya, para que otro toque no abra la pregunta dos veces
    this.ocupado.set(true);
    this.errorSalida.set(null);
    try {
      if (await this.confirmarSalida()) await this.sesion.salir();
    } catch {
      this.errorSalida.set('No pudimos borrar tus datos. Inténtalo de nuevo.');
    } finally {
      this.ocupado.set(false);
    }
  }

  private async confirmarSalida(): Promise<boolean> {
    const alerta = await this.alertas.create({
      header: '¿Salir de MoviRD?',
      message:
        'Se borrarán de este teléfono tus favoritos, el historial de Compartir y tus ajustes de MoviRD.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Salir', role: 'destructive' },
      ],
    });
    await alerta.present();
    return (await alerta.onDidDismiss()).role === 'destructive';
  }

  protected abrirAjustes(acceso?: Acceso) {
    const abrir =
      acceso === 'ubicacion' && this.ubicacion.estado() === 'apagada'
        ? this.bluetooth.abrirAjustesUbicacion()
        : acceso === 'bluetooth' && this.bluetooth.estado() === 'apagado'
          ? this.bluetooth.abrirAjustesBluetooth()
          : this.bluetooth.abrirPermisos();
    void abrir.catch((error) => console.warn('No se pudieron abrir los ajustes', error));
  }

  protected cambiarApariencia(modo: string | number | undefined) {
    if (modo === 'sistema' || modo === 'claro' || modo === 'oscuro') {
      this.apariencia.cambiar(modo);
    }
  }

  private permitido(acceso: Acceso): boolean {
    switch (acceso) {
      case 'ubicacion':
        return this.ubicacion.permitida();
      case 'bluetooth':
        return this.bluetooth.permitido();
      case 'movimiento':
        return this.movimiento.habilitado();
    }
  }

  private async cambiarAcceso(acceso: Acceso, permitido: boolean): Promise<void> {
    if (permitido && acceso !== 'movimiento' && !(await this.dialogo.confirmar(acceso))) return;
    switch (acceso) {
      case 'ubicacion':
        await this.ubicacion.cambiarPermiso(permitido);
        break;
      case 'bluetooth':
        await this.bluetooth.cambiarPermiso(permitido);
        break;
      case 'movimiento':
        if (permitido) await this.solicitud.activar(false);
        else await this.movimiento.desactivar();
        break;
    }
  }
}
