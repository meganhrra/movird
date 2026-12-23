import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { SiguiendoPageRoutingModule } from './siguiendo-routing.module';
import { LlegasteComponent } from './llegaste/llegaste.component';
import { SiguiendoPage } from './siguiendo.page';
import { AgarraderaHojaComponent } from '../../components/agarradera-hoja/agarradera-hoja.component';
import { AvisoUbicacionMapaComponent } from '../../components/aviso-ubicacion-mapa/aviso-ubicacion-mapa.component';
import { TarjetaSinUbicacionComponent } from '../../components/tarjeta-sin-ubicacion/tarjeta-sin-ubicacion.component';
import { ControlesMapaComponent } from '../../components/controles-mapa/controles-mapa.component';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    SiguiendoPageRoutingModule,
    AgarraderaHojaComponent,
    ControlesMapaComponent,
    AvisoUbicacionMapaComponent,
    TarjetaSinUbicacionComponent,
  ],
  declarations: [SiguiendoPage, LlegasteComponent],
})
export class SiguiendoPageModule {}
