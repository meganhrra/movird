import {
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { RouterLink } from '@angular/router';
import { addIcons } from 'ionicons';
import { speedometerOutline, navigateOutline, settingsOutline } from 'ionicons/icons';
import { textoVelocidad } from '../../data/formato-ubicacion';
import { MovimientoService } from '../../services/movimiento.service';
import { SolicitudMovimientoService } from '../../services/solicitud-movimiento.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { ahoraCadaSegundo } from '../../shared/ahora-cada-segundo';
import { BotonSensorComponent } from '../boton-sensor/boton-sensor.component';

const ANTIGUEDAD_VELOCIDAD_MS = 10_000;

@Component({
  selector: 'app-controles-mapa',
  standalone: true,
  imports: [IonicModule, BotonSensorComponent, RouterLink],
  templateUrl: './controles-mapa.component.html',
  styleUrls: ['./controles-mapa.component.scss'],
})
export class ControlesMapaComponent implements OnDestroy {
  readonly visible = input(false);
  readonly mostrarVelocidad = input(false);
  readonly centrar = output<void>();
  protected movimiento = inject(MovimientoService);
  private solicitud = inject(SolicitudMovimientoService);
  private ubicacion = inject(UbicacionService);
  private ahora = ahoraCadaSegundo(() => this.visible() && this.mostrarVelocidad());
  protected aviso = signal<string | null>(null);
  private temporizadorAviso?: ReturnType<typeof setTimeout>;

  protected velocidadTexto = computed(() => {
    const posicion = this.ubicacion.posicion();
    if (
      this.ubicacion.estado() !== 'en-vivo' ||
      !posicion ||
      this.ahora() - posicion.hora > ANTIGUEDAD_VELOCIDAD_MS ||
      posicion.velocidad === null ||
      !Number.isFinite(posicion.velocidad) ||
      posicion.velocidad < 0
    ) {
      return '— km/h';
    }
    return textoVelocidad(posicion.velocidad);
  });

  constructor() {
    addIcons({ speedometerOutline, navigateOutline, settingsOutline });
    let detectadas = this.movimiento.sacudidasDetectadas();
    effect(() => {
      const actuales = this.movimiento.sacudidasDetectadas();
      const visible = this.visible();
      if (!visible) this.limpiarAviso();
      if (actuales !== detectadas) {
        detectadas = actuales;
        if (visible && untracked(this.movimiento.activo)) {
          this.limpiarAviso();
          untracked(() => this.centrar.emit());
        }
      }
    });
  }

  protected async alternarSensor() {
    if (!this.visible()) return;
    this.limpiarAviso();
    if (this.movimiento.habilitado()) {
      await this.movimiento.desactivar();
    } else {
      await this.solicitud.activar();
    }
    if (!this.visible()) return;

    const error = this.movimiento.error();
    const mensaje = this.movimiento.permisoDenegado()
      ? 'Falta el permiso del sensor.'
      : (error ?? (this.movimiento.activo() ? 'Sacude dos veces para centrar' : null));
    if (mensaje) {
      this.aviso.set(mensaje);
      this.temporizadorAviso = setTimeout(() => this.limpiarAviso(), error ? 6000 : 2000);
    }
  }

  ngOnDestroy() {
    this.limpiarAviso();
  }

  private limpiarAviso() {
    clearTimeout(this.temporizadorAviso);
    this.aviso.set(null);
  }
}
