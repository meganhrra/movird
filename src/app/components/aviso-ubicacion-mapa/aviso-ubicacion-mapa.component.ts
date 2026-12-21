import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { closeOutline, locateOutline, refreshOutline, settingsOutline } from 'ionicons/icons';
import { UbicacionService } from '../../services/ubicacion.service';
import { PROBLEMAS_UBICACION } from '../problema-ubicacion/problema-ubicacion.component';

// Aviso en el centro del mapa, entre lo que tapan el encabezado y la hoja. Si la pantalla tiene
// otros controles, lo ajusta con --aviso-arriba y --aviso-abajo
@Component({
  selector: 'app-aviso-ubicacion-mapa',
  standalone: true,
  imports: [IonicModule, RouterLink],
  templateUrl: './aviso-ubicacion-mapa.component.html',
  styleUrls: ['./aviso-ubicacion-mapa.component.scss'],
})
export class AvisoUbicacionMapaComponent {
  readonly oculto = input(false);
  readonly resaltado = input(false);
  // Solo donde el mapa sirve sin saber dónde está la persona
  readonly cerrable = input(false);
  readonly cerrar = output<void>();

  private ubicacion = inject(UbicacionService);
  private reintentando = signal(false);

  protected readonly problema = computed(() => PROBLEMAS_UBICACION[this.ubicacion.estado()]);
  // Buscar puede tardar 15 s: al reintentar, el aviso se queda y lo dice
  protected readonly buscando = computed(
    () => this.reintentando() && this.ubicacion.estado() === 'buscando',
  );

  constructor() {
    addIcons({ closeOutline, locateOutline, refreshOutline, settingsOutline });
  }

  protected async reintentar() {
    this.reintentando.set(true);
    await this.ubicacion.pedir();
    this.reintentando.set(false);
  }
}
