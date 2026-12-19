import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { ModalController, ScrollCustomEvent, ToastController } from '@ionic/angular/lazy';
import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { DetallesPage } from './detalles.page';
import { DetallesPageModule } from './detalles.module';

describe('DetallesPage', () => {
  let fixture: ComponentFixture<DetallesPage>;
  const crearAviso = vi.fn();
  const crearVentana = vi.fn();

  function abrir(id: string, { esNativo = false, conUbicacion = true } = {}) {
    const plugin = new PluginBluetoothFalso();
    plugin.esNativo = esNativo;
    crearAviso.mockReset().mockResolvedValue({ present: async () => undefined });
    crearVentana.mockReset().mockResolvedValue({ present: async () => undefined });
    TestBed.configureTestingModule({
      imports: [DetallesPageModule],
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerBluetoothFalso(plugin),
        proveerUbicacionFalsa(),
        { provide: ToastController, useValue: { create: crearAviso } },
      ],
    });
    TestBed.overrideProvider(ModalController, { useValue: { create: crearVentana } });
    if (conUbicacion) {
      const ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
      // Parqueo Centro queda a unos 54 m de este punto
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.4505, lng: -70.6965 }));
    }
    fixture = TestBed.createComponent(DetallesPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  const pagina = () => fixture.nativeElement as HTMLElement;
  const texto = (selector: string) =>
    pagina().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const filas = () =>
    Array.from(pagina().querySelectorAll('ion-list.lista-datos ion-label')).map((fila) =>
      ['.titulo', '.valor'].map((s) => fila.querySelector(s)?.textContent?.trim()),
    );

  it('muestra los datos del parqueo en el orden del diseño', () => {
    abrir('1');

    expect(texto('h1')).toBe('Parqueo Centro');
    expect(texto('.tipo')).toBe('Público');
    expect(texto('.precio')).toBe('RD$ 100 por hora');
    expect(texto('.disponibilidad')).toContain('12 espacios libres de 80');
    expect(filas()).toEqual([
      ['Dirección', 'Calle del Sol, Los Pepines · Santiago'],
      ['Distancia', '50 m de ti'],
      ['Entrada', 'Por la calle del Sol'],
      ['Horario', 'Todos los días, 24 horas'],
      ['Vehículos', 'Carros y motores'],
      ['Pago', 'Efectivo o tarjeta'],
      ['Teléfono', '809-555-0142'],
    ]);
  });

  it('sin ubicación no muestra la fila de distancia', () => {
    abrir('1', { conUbicacion: false });

    expect(filas().map(([titulo]) => titulo)).not.toContain('Distancia');
  });

  it('sin confirmar no inventa espacios libres', () => {
    abrir('2');

    expect(texto('.disponibilidad .estado')).toBe('Disponibilidad sin confirmar');
    expect(texto('.disponibilidad .espacios')).toBe('40 espacios en total');
    expect(pagina().querySelector('.ocupacion')).toBeNull();
  });

  it('«Llamar» abre el marcador del teléfono', () => {
    abrir('1');

    const llamar = pagina().querySelector(
      'ion-list.lista-datos ion-button',
    ) as HTMLIonButtonElement;
    expect(llamar.href).toBe('tel:+18095550142');
  });

  it('«Cómo llegar» lleva a su pantalla', () => {
    abrir('3');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    const boton = Array.from(pagina().querySelectorAll<HTMLElement>('ion-footer ion-button')).at(
      -1,
    )!;
    boton.click();

    expect(boton.textContent?.trim()).toBe('Cómo llegar');
    const destino = navegar.mock.calls[0][0] as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(destino)).toBe('/parqueo/3/como-llegar');
  });

  it('en el navegador no ofrece enviar por Bluetooth', () => {
    abrir('1');

    // Se leen los botones y no el texto de ion-footer: cuando Ionic ya registró sus
    // componentes en jsdom, Stencil cambia el textContent de ion-footer y devuelve vacío
    const botones = Array.from(pagina().querySelectorAll('ion-footer ion-button'));
    expect(botones.map((b) => b.textContent?.trim())).toEqual(['Cómo llegar']);
  });

  it('en el teléfono, «Enviar» abre la ventana de enviar con este parqueo', async () => {
    abrir('4', { esNativo: true });

    pagina().querySelector<HTMLElement>('ion-footer ion-button')!.click();
    await fixture.whenStable();

    expect(crearVentana).toHaveBeenCalledWith(
      expect.objectContaining({ componentProps: { parqueo: expect.objectContaining({ id: 4 }) } }),
    );
  });

  it('el corazón guarda el parqueo y avisa', async () => {
    abrir('4'); // Las Carreras no es favorito de demostración

    await fixture.componentInstance.cambiarFavorito();
    fixture.detectChanges();

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Guardado en favoritos' }),
    );
    expect(pagina().querySelector('.favorito')?.getAttribute('aria-label')).toBe(
      'Quitar de favoritos',
    );
  });

  it('al bajar, el encabezado se vuelve sólido y muestra el nombre', () => {
    abrir('1');
    const deslizar = (scrollTop: number) => {
      fixture.componentInstance.alDeslizar({ detail: { scrollTop } } as ScrollCustomEvent);
      fixture.detectChanges();
    };

    deslizar(100);
    expect(pagina().querySelector('ion-header')?.classList).not.toContain('solido');

    deslizar(300);
    expect(pagina().querySelector('ion-header')?.classList).toContain('solido');
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    abrir('1', { esNativo: true });

    expect(iconosSinOcultar(pagina())).toEqual([]);
  });
});
