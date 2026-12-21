import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { By } from '@angular/platform-browser';

import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import type { EstadoUbicacion } from '../../services/ubicacion.service';
import { ProblemaUbicacionComponent, esProblemaUbicacion } from './problema-ubicacion.component';

describe('ProblemaUbicacionComponent', () => {
  let plugin: PluginBluetoothFalso;
  let fixture: ComponentFixture<ProblemaUbicacionComponent>;

  const botones = () =>
    Array.from(fixture.nativeElement.querySelectorAll('ion-button')) as HTMLElement[];
  const nombres = () => botones().map((b) => b.textContent?.trim());

  function abrir(estado: EstadoUbicacion, esNativo = true) {
    plugin.esNativo = esNativo;
    fixture = TestBed.createComponent(ProblemaUbicacionComponent);
    fixture.componentRef.setInput('estado', estado);
    fixture.detectChanges();
  }

  beforeEach(() => {
    plugin = new PluginBluetoothFalso();
    TestBed.configureTestingModule({
      imports: [ProblemaUbicacionComponent],
      providers: [provideRouter([]), proveerBluetoothFalso(plugin)],
    });
  });

  it('solo los estados que la persona puede resolver son un problema', () => {
    expect(esProblemaUbicacion('sin-permiso')).toBe(true);
    expect(esProblemaUbicacion('apagada')).toBe(true);
    expect(esProblemaUbicacion('sin-senal')).toBe(true);
    expect(esProblemaUbicacion('error')).toBe(true);
    expect(esProblemaUbicacion('inactivo')).toBe(false);
    expect(esProblemaUbicacion('buscando')).toBe(false);
    expect(esProblemaUbicacion('en-vivo')).toBe(false);
  });

  it.each<EstadoUbicacion>(['desactivada', 'sin-permiso', 'apagada', 'sin-senal', 'error'])(
    'el lector de pantalla anuncia el aviso «%s» sin leer el botón',
    (estado) => {
      abrir(estado);

      const aviso: HTMLElement = fixture.nativeElement.querySelector('[role="alert"]');
      expect(aviso.querySelector('h2')).not.toBeNull();
      expect(aviso.querySelector('ion-button')).toBeNull();
    },
  );

  it.each(['sin-permiso', 'apagada', 'desactivada'] as const)(
    'con %s lleva a la sección de ubicación de Configuración',
    (estado) => {
      abrir(estado);
      expect(nombres()).toEqual(['Configuración']);
      const enlace = fixture.debugElement.query(By.directive(RouterLink)).injector.get(RouterLink);
      expect(TestBed.inject(Router).serializeUrl(enlace.urlTree!)).toBe(
        '/configuracion?acceso=ubicacion',
      );
      expect(plugin.llamo('openAppSettings')).toBe(false);
    },
  );

  it('sin señal sugiere salir a un lugar abierto y ofrece intentar de nuevo', () => {
    const reintentar = vi.fn();
    abrir('sin-senal');
    fixture.componentInstance.reintentar.subscribe(reintentar);

    expect(fixture.nativeElement.textContent).toContain('lugar abierto');
    expect(nombres()).toEqual(['Intentar de nuevo']);

    botones()[0].click();

    expect(reintentar).toHaveBeenCalled();
  });

  it('otro error también deja intentar de nuevo', () => {
    abrir('error');

    expect(nombres()).toEqual(['Intentar de nuevo']);
  });

  it('un estado que no es problema no muestra nada', () => {
    abrir('en-vivo');

    expect(fixture.nativeElement.querySelector('.problema')).toBeNull();
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    abrir('sin-permiso');

    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
