import { TestBed } from '@angular/core/testing';
import { AlmacenamientoService } from './almacenamiento.service';
import { VozService, idiomaEspanol } from './voz.service';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { PluginVozFalso, proveerVozFalsa } from '../testing/voz-falsa';

describe('idiomaEspanol', () => {
  it.each([
    [['en-US', 'es-ES', 'es-US', 'es-DO'], 'es-DO'],
    [['es-ES', 'es-MX', 'es-US'], 'es-US'],
    [['es_ES', 'es_MX'], 'es_MX'],
    [['en-US', 'es-ES'], 'es-ES'],
    [['en-US', 'eu-ES'], null],
  ])('de %j elige %s', (idiomas, elegido) => {
    expect(idiomaEspanol(idiomas)).toBe(elegido);
  });
});

describe('VozService', () => {
  let plugin: PluginVozFalso;
  let almacenamiento: AlmacenamientoFalso;

  const crear = () => {
    TestBed.configureTestingModule({
      providers: [proveerVozFalsa(plugin), proveerAlmacenamientoFalso()],
    });
    almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
  };

  beforeEach(() => {
    plugin = new PluginVozFalso();
    crear();
  });

  it('lee en el español que tenga el equipo', async () => {
    await TestBed.inject(VozService).decir('Gira a la izquierda');

    expect(plugin.dichos).toEqual([{ text: 'Gira a la izquierda', lang: 'es-US' }]);
  });

  it('sin español en el equipo no lee nada', async () => {
    plugin.idiomas = ['en-US'];

    await TestBed.inject(VozService).decir('Gira a la izquierda');

    expect(plugin.dichos).toEqual([]);
  });

  it('si las voces cargan tarde, las vuelve a buscar en el próximo aviso', async () => {
    const voz = TestBed.inject(VozService);
    plugin.idiomas = [];
    await voz.decir('Gira a la izquierda');
    plugin.idiomas = ['es-ES'];

    await voz.decir('Gira a la derecha');

    expect(plugin.dichos).toEqual([{ text: 'Gira a la derecha', lang: 'es-ES' }]);
  });

  it('apagada no lee y corta lo que estaba diciendo', async () => {
    const voz = TestBed.inject(VozService);

    await voz.cambiar(false);
    await voz.decir('Gira a la izquierda');

    expect(plugin.dichos).toEqual([]);
    expect(plugin.callado).toBe(1);
    expect(almacenamiento.datos.get('voz')).toBe(false);
  });

  it('si se apaga antes de empezar a leer, no lee', async () => {
    const voz = TestBed.inject(VozService);

    const leyendo = voz.decir('Gira a la izquierda');
    await voz.cambiar(false);
    await leyendo;

    expect(plugin.dichos).toEqual([]);
  });

  it('recuerda que se apagó', async () => {
    // Aunque el almacenamiento tarde más que el idioma
    almacenamiento.obtener = <T>() =>
      new Promise<T>((listo) => setTimeout(() => listo(false as T)));
    const voz = TestBed.inject(VozService);

    await voz.decir('Gira a la izquierda');

    expect(voz.activa()).toBe(false);
    expect(plugin.dichos).toEqual([]);
  });

  it('si el plugin falla, no rompe la guía', async () => {
    plugin.speak = () => Promise.reject(new Error('Not implemented'));

    await expect(TestBed.inject(VozService).decir('Gira')).resolves.toBeUndefined();
  });
});
