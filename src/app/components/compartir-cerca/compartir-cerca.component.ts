import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, input } from '@angular/core';
import { IonicModule, ModalController, NavController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bluetoothOutline,
  carSportOutline,
  checkmarkCircle,
  closeOutline,
  paperPlaneOutline,
  phonePortraitOutline,
  refreshOutline,
} from 'ionicons/icons';
import { Parqueo } from '../../data/parqueos';
import { DistanciaPipe } from '../../shared/distancia.pipe';
import { BluetoothService, type TelefonoCercano } from '../../services/bluetooth.service';
import {
  ProblemaBluetoothComponent,
  TITULOS_PROBLEMA,
  esProblemaBluetooth,
} from '../problema-bluetooth/problema-bluetooth.component';

const CERCANIA = ['Un poco lejos', 'Cerca', 'Muy cerca'] as const;

// Abre la ventana como hoja desde cualquier pantalla (la tarjeta o la sección Compartir)
export async function abrirEnviarParqueo(
  modalCtrl: ModalController,
  parqueo: Parqueo,
): Promise<void> {
  const ventana = await modalCtrl.create({
    component: CompartirCercaComponent,
    componentProps: { parqueo },
    cssClass: 'hoja-auto',
    breakpoints: [0, 1],
    initialBreakpoint: 1,
    // Ionic pasa este nombre a la ventana para el lector de pantalla
    htmlAttributes: { 'aria-label': 'Enviar a un teléfono cercano' },
  });
  await ventana.present();
}

@Component({
  selector: 'app-compartir-cerca',
  standalone: true,
  imports: [IonicModule, NgTemplateOutlet, ProblemaBluetoothComponent, DistanciaPipe],
  templateUrl: './compartir-cerca.component.html',
  styleUrls: ['./compartir-cerca.component.scss'],
})
export class CompartirCercaComponent implements OnInit, OnDestroy {
  readonly parqueo = input.required<Parqueo>();

  private modalCtrl = inject(ModalController);
  private nav = inject(NavController);
  private bluetooth = inject(BluetoothService);

  readonly estado = this.bluetooth.estado;
  readonly cercanos = this.bluetooth.cercanos;
  readonly hayProblema = computed(() => esProblemaBluetooth(this.estado()));

  // Lo que anuncia el lector de pantalla cuando cambia el estado
  readonly mensaje = computed(() => {
    const estado = this.estado();
    switch (estado) {
      case 'preparando':
        return 'Preparando el Bluetooth';
      case 'buscando':
        return 'Buscando teléfonos cercanos';
      case 'busqueda-terminada':
        return this.cercanos().length > 0
          ? 'Elige un teléfono de la lista'
          : 'No encontramos ningún teléfono cerca';
      case 'enviando':
        return 'Enviando el parqueo';
      case 'enviado':
        return 'Parqueo enviado';
      case 'error':
        return 'No se pudo enviar';
      default:
        return TITULOS_PROBLEMA[estado] ?? '';
    }
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      bluetoothOutline,
      carSportOutline,
      checkmarkCircle,
      closeOutline,
      paperPlaneOutline,
      phonePortraitOutline,
      refreshOutline,
    });
  }

  ngOnInit() {
    void this.bluetooth.buscarCercanos();
  }

  // Al cerrar la ventana se deja de buscar y se corta cualquier conexión
  ngOnDestroy() {
    void this.bluetooth.detener();
  }

  buscar() {
    void this.bluetooth.buscarCercanos();
  }

  enviar(telefono: TelefonoCercano) {
    void this.bluetooth.enviarParqueo(telefono, this.parqueo());
  }

  cerrar() {
    void this.modalCtrl.dismiss();
  }

  async gestionarPermiso(acceso: 'ubicacion' | 'bluetooth') {
    await this.modalCtrl.dismiss();
    await this.nav.navigateForward('/configuracion', { queryParams: { acceso } });
  }

  cercania(telefono: TelefonoCercano): string {
    return CERCANIA[this.barras(telefono) - 1];
  }

  // Según la señal (RSSI): cuanto más cerca de 0, más cerca está el otro teléfono
  barras(telefono: TelefonoCercano): 1 | 2 | 3 {
    if (telefono.senal >= -60) {
      return 3;
    }
    return telefono.senal >= -80 ? 2 : 1;
  }
}
