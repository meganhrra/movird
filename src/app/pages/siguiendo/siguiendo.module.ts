import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';

import { SiguiendoPageRoutingModule } from './siguiendo-routing.module';
import { SiguiendoPage } from './siguiendo.page';

@NgModule({
  imports: [CommonModule, IonicModule, SiguiendoPageRoutingModule],
  declarations: [SiguiendoPage],
})
export class SiguiendoPageModule {}
