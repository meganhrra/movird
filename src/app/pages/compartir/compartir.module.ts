import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { CompartirPageRoutingModule } from './compartir-routing.module';
import { CompartirPage } from './compartir.page';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import { ProblemaBluetoothComponent } from '../../components/problema-bluetooth/problema-bluetooth.component';
import { TarjetaParqueoComponent } from '../../components/tarjeta-parqueo/tarjeta-parqueo.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    CompartirPageRoutingModule,
    ProblemaBluetoothComponent,
    EstadoVacioComponent,
    TarjetaParqueoComponent,
    SharedModule,
  ],
  declarations: [CompartirPage],
})
export class CompartirPageModule {}
