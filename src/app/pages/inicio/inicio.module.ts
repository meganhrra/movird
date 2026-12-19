import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { InicioPageRoutingModule } from './inicio-routing.module';
import { InicioPage } from './inicio.page';

import { MapaParqueoComponent } from '../../components/mapa-parqueo/mapa-parqueo.component';
import { TarjetaParqueoComponent } from '../../components/tarjeta-parqueo/tarjeta-parqueo.component';
import { TarjetaSinUbicacionComponent } from '../../components/tarjeta-sin-ubicacion/tarjeta-sin-ubicacion.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    InicioPageRoutingModule,
    MapaParqueoComponent,
    TarjetaParqueoComponent,
    TarjetaSinUbicacionComponent,
    SharedModule,
  ],
  declarations: [InicioPage],
})
export class InicioPageModule {}
