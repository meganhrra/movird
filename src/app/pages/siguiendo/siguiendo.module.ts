import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { SiguiendoPageRoutingModule } from './siguiendo-routing.module';
import { LlegasteComponent } from './llegaste/llegaste.component';
import { SiguiendoPage } from './siguiendo.page';
import { ControlesMapaComponent } from '../../components/controles-mapa/controles-mapa.component';

@NgModule({
  imports: [CommonModule, IonicModule, SiguiendoPageRoutingModule, ControlesMapaComponent],
  declarations: [SiguiendoPage, LlegasteComponent],
})
export class SiguiendoPageModule {}
