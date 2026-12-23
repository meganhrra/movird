import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { MapaPageRoutingModule } from './mapa-routing.module';
import { MapaPage } from './mapa.page';
import { HojaFiltrosComponent } from '../../components/hoja-filtros/hoja-filtros.component';
import { TarjetaParqueoComponent } from '../../components/tarjeta-parqueo/tarjeta-parqueo.component';
import { SugerenciasParqueosComponent } from '../../components/sugerencias-parqueos/sugerencias-parqueos.component';
import { SharedModule } from '../../shared/shared-module';
import { AvisoUbicacionMapaComponent } from '../../components/aviso-ubicacion-mapa/aviso-ubicacion-mapa.component';
import { ControlesMapaComponent } from '../../components/controles-mapa/controles-mapa.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    MapaPageRoutingModule,
    TarjetaParqueoComponent,
    HojaFiltrosComponent,
    ControlesMapaComponent,
    AvisoUbicacionMapaComponent,
    SugerenciasParqueosComponent,
    SharedModule,
  ],
  declarations: [MapaPage],
})
export class MapaPageModule {}
