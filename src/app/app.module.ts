import { provideHttpClient } from '@angular/common/http';
import { NgModule, inject, provideAppInitializer } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular/lazy';
import { IonicStorageModule } from '@ionic/storage-angular';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { AparienciaService } from './services/apariencia.service';
import { SincronizacionService } from './services/sincronizacion.service';

@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    // Las ventanas de ModalController reciben componentProps en sus input()
    IonicModule.forRoot({
      useSetInputAPI: true,
      animated: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    }),
    IonicStorageModule.forRoot({ name: 'movird' }),
    AppRoutingModule,
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideHttpClient(),
    // La apariencia y la sincronización arrancan con la app, no con la primera pantalla que las usa
    provideAppInitializer(() => {
      inject(AparienciaService);
      inject(SincronizacionService);
    }),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
