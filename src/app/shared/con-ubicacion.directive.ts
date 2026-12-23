import { Directive, inject, input } from '@angular/core';
import { AlertController, NavController } from '@ionic/angular/lazy';
import { PROBLEMAS_UBICACION } from '../components/problema-ubicacion/problema-ubicacion.component';
import { UbicacionService, sinAccesoAUbicacion } from '../services/ubicacion.service';

// En vez de routerLink, para las pantallas que guían: sin acceso a la ubicación no abre y
// explica por qué. Sin señal sí abre, porque puede volver en cualquier momento
@Directive({
  selector: '[appConUbicacion]',
  standalone: true,
  host: { '(click)': 'abrir()' },
})
export class ConUbicacionDirective {
  readonly appConUbicacion = input.required<unknown[]>();
  private ubicacion = inject(UbicacionService);
  private nav = inject(NavController);
  private alertas = inject(AlertController);
  private abriendo = false;

  protected async abrir() {
    if (this.abriendo) return;
    this.abriendo = true;
    try {
      // Pudo encenderla sin salir de la app
      await this.ubicacion.revisarPermiso();
      if (sinAccesoAUbicacion(this.ubicacion.estado())) await this.avisar();
      else await this.nav.navigateForward(this.appConUbicacion());
    } finally {
      this.abriendo = false;
    }
  }

  private async avisar() {
    const alerta = await this.alertas.create({
      header: PROBLEMAS_UBICACION[this.ubicacion.estado()]?.titulo,
      message: 'MoviRD necesita tu ubicación para guiarte hasta el parqueo.',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Configuración', role: 'configuracion' },
      ],
    });
    await alerta.present();
    if ((await alerta.onDidDismiss()).role === 'configuracion') {
      await this.nav.navigateForward('/configuracion', { queryParams: { acceso: 'ubicacion' } });
    }
  }
}
