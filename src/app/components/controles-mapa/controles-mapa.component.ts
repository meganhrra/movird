import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { speedometerOutline, navigateOutline } from 'ionicons/icons';
import { textoVelocidad } from '../../data/formato-ubicacion';
import { MovimientoService } from '../../services/movimiento.service';
import { SolicitudMovimientoService } from '../../services/solicitud-movimiento.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { ahoraCadaSegundo } from '../../shared/ahora-cada-segundo';
import { BotonSensorComponent } from '../boton-sensor/boton-sensor.component';
import { VentanaSensorComponent } from '../ventana-sensor/ventana-sensor.component';

const ANTIGUEDAD_VELOCIDAD_MS = 10_000;

@Component({
  selector: 'app-controles-mapa',
  standalone: true,
  imports: [IonicModule, BotonSensorComponent, VentanaSensorComponent],
  templateUrl: './controles-mapa.component.html',
  styleUrls: ['./controles-mapa.component.scss'],
  host: { '(document:pointerdown)': 'cerrarSiTocaFuera($event)' },
})
export class ControlesMapaComponent {
  readonly visible = input(false);
  readonly mostrarVelocidad = input(false);
  readonly conVerMas = input(false);
  readonly centrar = output<void>();
  readonly verMas = output<void>();
  readonly abrir = output<void>();
  protected movimiento = inject(MovimientoService);
  private solicitud = inject(SolicitudMovimientoService);
  private ubicacion = inject(UbicacionService);
  private ahora = ahoraCadaSegundo(() => this.visible() && this.mostrarVelocidad());
  private controles = inject<ElementRef<HTMLElement>>(ElementRef);
  protected abierta = signal(false);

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
    addIcons({ speedometerOutline, navigateOutline });
    let detectadas = this.movimiento.sacudidasDetectadas();
    effect(() => {
      const actuales = this.movimiento.sacudidasDetectadas();
      const visible = this.visible();
      if (!visible) this.abierta.set(false);
      if (actuales !== detectadas) {
        detectadas = actuales;
        if (visible && untracked(this.movimiento.activo)) {
          // Deja ver el mapa ya centrado
          this.abierta.set(false);
          untracked(() => this.centrar.emit());
        }
      }
    });
  }

  // Encendido, muestra lo que mide. Apagado, primero lo activa
  protected async pulsarSensor() {
    if (!this.visible()) return;
    if (this.abierta()) {
      this.abierta.set(false);
      return;
    }
    if (!this.movimiento.activo()) {
      // Si ya lo había permitido en MoviRD, solo falta que responda el teléfono
      if (this.movimiento.habilitado()) await this.movimiento.activar();
      else await this.solicitud.activar();
    }
    // Sin error y sin activar, la persona dijo que no: no hay nada que mostrar
    if (!this.visible() || !(this.movimiento.activo() || this.movimiento.error())) return;
    this.abierta.set(true);
    this.abrir.emit();
  }

  protected cerrarSiTocaFuera(evento: Event) {
    if (!evento.composedPath().includes(this.controles.nativeElement)) this.abierta.set(false);
  }
}
