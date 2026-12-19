import { TestBed } from '@angular/core/testing';
import { PluginPantallaFalso, proveerPantallaFalsa } from '../testing/pantalla-falsa';
import { PantallaService } from './pantalla.service';

describe('PantallaService', () => {
  let plugin: PluginPantallaFalso;

  beforeEach(() => {
    plugin = new PluginPantallaFalso();
    TestBed.configureTestingModule({ providers: [proveerPantallaFalsa(plugin)] });
  });

  it('mantiene la pantalla encendida y después la deja apagar', async () => {
    const pantalla = TestBed.inject(PantallaService);

    await pantalla.mantenerEncendida();
    expect(plugin.encendida).toBe(true);

    await pantalla.dejarApagar();
    expect(plugin.encendida).toBe(false);
  });

  it('si el navegador no lo permite, no falla', async () => {
    const noDisponible = () => Promise.reject(new Error('Screen Wake Lock API not available'));
    plugin.keepAwake = noDisponible;
    plugin.allowSleep = noDisponible;
    const pantalla = TestBed.inject(PantallaService);

    await expect(pantalla.mantenerEncendida()).resolves.toBeUndefined();
    await expect(pantalla.dejarApagar()).resolves.toBeUndefined();
  });
});
