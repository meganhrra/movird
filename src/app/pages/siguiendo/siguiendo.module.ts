import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { SiguiendoPageRoutingModule } from './siguiendo-routing.module';
import { LlegasteComponent } from './llegaste/llegaste.component';
import { SiguiendoPage } from './siguiendo.page';

@NgModule({
  imports: [CommonModule, IonicModule, SiguiendoPageRoutingModule],
  declarations: [SiguiendoPage, LlegasteComponent],
})
export class SiguiendoPageModule {}
