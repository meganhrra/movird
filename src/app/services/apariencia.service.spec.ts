import { TestBed } from '@angular/core/testing';
import { AparienciaService } from './apariencia.service';

describe('AparienciaService', () => {
  let cambioSistema: (evento: MediaQueryListEvent) => void;

  beforeEach(() => {
    localStorage.removeItem('movird.apariencia');
    vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({
      media,
      matches: false,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: (_tipo: string, callback: EventListenerOrEventListenerObject | null) => {
        cambioSistema = callback as (evento: MediaQueryListEvent) => void;
      },
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem('movird.apariencia');
    document.documentElement.classList.remove('ion-palette-dark');
  });

  it('empieza en claro aunque el teléfono esté en oscuro', () => {
    const servicio = TestBed.inject(AparienciaService);
    cambioSistema({ matches: true } as MediaQueryListEvent);
    expect(servicio.modo()).toBe('claro');
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(false);
  });

  it('recuerda «Sistema» si la persona lo eligió', () => {
    localStorage.setItem('movird.apariencia', 'sistema');
    expect(TestBed.inject(AparienciaService).modo()).toBe('sistema');
  });

  it('sigue el sistema y permite elegir y recordar una apariencia manual', () => {
    const servicio = TestBed.inject(AparienciaService);
    servicio.cambiar('sistema');
    cambioSistema({ matches: true } as MediaQueryListEvent);
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(true);
    servicio.cambiar('claro');
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(false);
    cambioSistema({ matches: true } as MediaQueryListEvent);
    expect(servicio.oscuro()).toBe(false);
    servicio.cambiar('oscuro');
    expect(localStorage.getItem('movird.apariencia')).toBe('oscuro');
    expect(servicio.oscuro()).toBe(true);
    servicio.cambiar('sistema');
    expect(servicio.oscuro()).toBe(true);
  });
});
