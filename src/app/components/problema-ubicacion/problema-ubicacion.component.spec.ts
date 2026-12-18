import { ComponentFixture, TestBed } from '@angular/core/testing';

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
      providers: [proveerBluetoothFalso(plugin)],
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

  it('sin permiso explica para qué se usa y lleva a los ajustes de la app', () => {
    abrir('sin-permiso');

    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('necesita permiso');
    expect(fixture.nativeElement.textContent).toContain('MoviRD no la guarda');
    expect(nombres()).toEqual(['Abrir ajustes', 'Intentar de nuevo']);

    botones()[0].click();

    expect(plugin.llamo('openAppSettings')).toBe(true);
  });

  it('en el navegador no ofrece abrir ajustes, que no existen', () => {
    abrir('sin-permiso', false);

    expect(nombres()).toEqual(['Intentar de nuevo']);
  });

  it('con la ubicación apagada ofrece «Activar», que vuelve a pedirla', () => {
    const reintentar = vi.fn();
    abrir('apagada');
    fixture.componentInstance.reintentar.subscribe(reintentar);

    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('apagada');
    expect(nombres()).toEqual(['Activar']);

    botones()[0].click();

    expect(reintentar).toHaveBeenCalled();
  });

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
