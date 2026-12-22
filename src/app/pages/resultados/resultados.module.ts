import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { ResultadosPageRoutingModule } from './resultados-routing.module';
import { ResultadosPage } from './resultados.page';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import { HojaFiltrosComponent } from '../../components/hoja-filtros/hoja-filtros.component';
import { MapaParqueoComponent } from '../../components/mapa-parqueo/mapa-parqueo.component';
import { TarjetaSinUbicacionComponent } from '../../components/tarjeta-sin-ubicacion/tarjeta-sin-ubicacion.component';
import { TarjetaParqueoComponent } from '../../components/tarjeta-parqueo/tarjeta-parqueo.component';
import { AgarraderaHojaComponent } from '../../components/agarradera-hoja/agarradera-hoja.component';
import { SugerenciasParqueosComponent } from '../../components/sugerencias-parqueos/sugerencias-parqueos.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    ResultadosPageRoutingModule,
    TarjetaParqueoComponent,
    TarjetaSinUbicacionComponent,
    EstadoVacioComponent,
    HojaFiltrosComponent,
    MapaParqueoComponent,
    AgarraderaHojaComponent,
    SugerenciasParqueosComponent,
    SharedModule,
  ],
  declarations: [ResultadosPage],
})
export class ResultadosPageModule {}
