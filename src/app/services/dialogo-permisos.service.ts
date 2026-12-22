import { Injectable, inject } from '@angular/core';
import { AlertController } from '@ionic/angular/lazy';

export type Acceso = 'ubicacion' | 'movimiento' | 'bluetooth';

export const CONFIRMACIONES: Record<Acceso, { titulo: string; mensaje: string }> = {
  ubicacion: {
    titulo: '¿Permitir la ubicación en MoviRD?',
    mensaje: 'MoviRD la usa para mostrarte los parqueos cercanos y guiarte.',
  },
  movimiento: {
    titulo: '¿Permitir el sensor de movimiento en MoviRD?',
    mensaje: 'MoviRD lo usa para centrar el mapa cuando sacudes el teléfono.',
  },
  bluetooth: {
    titulo: '¿Permitir el Bluetooth en MoviRD?',
    mensaje: 'MoviRD lo usa para enviar y recibir parqueos entre teléfonos cercanos.',
  },
};

@Injectable({ providedIn: 'root' })
export class DialogoPermisosService {
  private alertas = inject(AlertController);

  // Pregunta de MoviRD. El permiso del teléfono lo pide el sistema con su propio diálogo
  async confirmar(acceso: Acceso): Promise<boolean> {
    const { titulo, mensaje } = CONFIRMACIONES[acceso];
    const alerta = await this.alertas.create({
      header: titulo,
      message: mensaje,
      buttons: [
        { text: 'No permitir', role: 'cancel' },
        { text: 'Permitir', role: 'confirmar' },
      ],
    });
    await alerta.present();
    return (await alerta.onDidDismiss()).role === 'confirmar';
  }
}
