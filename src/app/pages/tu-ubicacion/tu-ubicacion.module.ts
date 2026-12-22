import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { TuUbicacionPageRoutingModule } from './tu-ubicacion-routing.module';
import { TuUbicacionPage } from './tu-ubicacion.page';
import { ProblemaUbicacionComponent } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { SharedModule } from '../../shared/shared-module';
import { MovimientoDatosComponent } from '../../components/movimiento-datos/movimiento-datos.component';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    TuUbicacionPageRoutingModule,
    ProblemaUbicacionComponent,
    MovimientoDatosComponent,
    SharedModule,
  ],
  declarations: [TuUbicacionPage],
})
export class TuUbicacionPageModule {}
