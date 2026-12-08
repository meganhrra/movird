import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { DetallesPageRoutingModule } from './detalles-routing.module';
import { DetallesPage } from './detalles.page';
import { HorarioParqueoComponent } from '../../components/horario-parqueo/horario-parqueo.component';
import { MapaParqueoComponent } from '../../components/mapa-parqueo/mapa-parqueo.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    DetallesPageRoutingModule,
    HorarioParqueoComponent,
    MapaParqueoComponent,
    SharedModule,
  ],
  declarations: [DetallesPage],
})
export class DetallesPageModule {}
