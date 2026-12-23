import { Component, inject, signal } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular/lazy';
import { EscenaBienvenidaComponent } from './escena-bienvenida.component';
import { SesionService } from '../../services/sesion.service';
import { PermisosInicialesService } from '../../services/permisos-iniciales.service';

@Component({
  selector: 'app-bienvenida',
  standalone: true,
  imports: [IonicModule, EscenaBienvenidaComponent],
  templateUrl: './bienvenida.component.html',
  styleUrl: './bienvenida.component.scss',
})
export class BienvenidaComponent {
  private sesion = inject(SesionService);
  private permisos = inject(PermisosInicialesService);
  private nav = inject(NavController);
  protected visible = signal(true);

  constructor() {
    this.permisos.preparar();
  }

  ionViewWillEnter() {
    this.visible.set(true);
  }

  ionViewDidLeave() {
    this.visible.set(false);
  }

  protected explorar() {
    this.sesion.explorar();
    this.permisos.iniciarMovimientoDesdeAcceso();
    void this.nav.navigateRoot('/inicio');
  }
}
