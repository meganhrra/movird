import { provideHttpClient } from '@angular/common/http';
import { NgModule, inject, provideAppInitializer } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular/lazy';
import { IonicStorageModule } from '@ionic/storage-angular';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { SincronizacionService } from './services/sincronizacion.service';

@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    // Las ventanas de ModalController reciben componentProps en sus input()
    IonicModule.forRoot({ useSetInputAPI: true }),
    IonicStorageModule.forRoot({ name: 'movird' }),
    AppRoutingModule,
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideHttpClient(),
    // La sincronización arranca con la app, no cuando se abre la primera pantalla que la usa
    provideAppInitializer(() => {
      inject(SincronizacionService);
    }),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
