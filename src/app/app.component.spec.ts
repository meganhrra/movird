import { signal } from '@angular/core';
import { SesionService } from './services/sesion.service';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { Router, RouterLink } from '@angular/router';

import { AppComponent } from './app.component';
import { AppModule } from './app.module';
import { iconosSinOcultar } from './testing/accesibilidad';
import { PLUGIN_BLUETOOTH } from './services/bluetooth.service';
import { PluginBluetoothFalso } from './testing/bluetooth-falso';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppModule],
      providers: [
        {
          provide: SesionService,
          useValue: { puedeEntrar: signal(true) },
        },
      ],
    }).compileComponents();
  });

  afterEach(async () => {
    await document.querySelector('ion-menu')?.componentOnReady();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should have the 5 MoviRD menu links', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const links = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .map((el) => el.injector.get(RouterLink));
    expect(links.length).toEqual(5);
    expect(router.serializeUrl(links[0].urlTree!)).toEqual('/inicio');
    expect(router.serializeUrl(links[2].urlTree!)).toEqual('/tu-ubicacion');
    expect(router.serializeUrl(links[3].urlTree!)).toEqual('/favoritos');
    expect(router.serializeUrl(links[4].urlTree!)).toEqual('/configuracion');
  });

  it('los íconos del menú no se anuncian como imágenes sin nombre', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });

  it('deja Tu ubicación después de Mapa y Configuración sola al final', () => {
    TestBed.overrideProvider(PLUGIN_BLUETOOTH, { useValue: new PluginBluetoothFalso() });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const grupos = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.menu-seccion'));
    const router = TestBed.inject(Router);
    const destinos = (grupo: HTMLElement) =>
      fixture.debugElement
        .queryAll(By.directive(RouterLink))
        .filter((el) => grupo.contains(el.nativeElement))
        .map((el) => router.serializeUrl(el.injector.get(RouterLink).urlTree!));
    expect(destinos(grupos[0])).toEqual([
      '/inicio',
      '/mapa',
      '/tu-ubicacion',
      '/favoritos',
      '/compartir',
    ]);
    expect(grupos[1].querySelector('h2')).toBeNull();
    expect(destinos(grupos[1])).toEqual(['/configuracion']);
  });
});
