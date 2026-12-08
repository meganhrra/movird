import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { ComoLlegarPageRoutingModule } from './como-llegar-routing.module';
import { ComoLlegarPage } from './como-llegar.page';
import { MapaParqueoComponent } from '../../components/mapa-parqueo/mapa-parqueo.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    ComoLlegarPageRoutingModule,
    MapaParqueoComponent,
    SharedModule,
  ],
  declarations: [ComoLlegarPage],
})
export class ComoLlegarPageModule {}
