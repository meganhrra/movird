import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavController } from '@ionic/angular/lazy';
import { PermisosInicialesService } from '../../services/permisos-iniciales.service';
import { SesionService } from '../../services/sesion.service';
import { BienvenidaComponent } from './bienvenida.component';

describe('BienvenidaComponent', () => {
  let fixture: ComponentFixture<BienvenidaComponent>;
  let explorar: ReturnType<typeof vi.fn>;
  let iniciarMovimiento: ReturnType<typeof vi.fn>;
  let navegar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    explorar = vi.fn();
    iniciarMovimiento = vi.fn();
    navegar = vi.fn();
    TestBed.configureTestingModule({
      imports: [BienvenidaComponent],
      providers: [
        { provide: SesionService, useValue: { explorar } },
        {
          provide: PermisosInicialesService,
          useValue: { preparar: vi.fn(), iniciarMovimientoDesdeAcceso: iniciarMovimiento },
        },
        { provide: NavController, useValue: { navigateRoot: navegar } },
      ],
    });
    fixture = TestBed.createComponent(BienvenidaComponent);
    fixture.detectChanges();
  });

  it('conserva las tres acciones de bienvenida y solo permite explorar sin cuenta', () => {
    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('ion-button') as NodeListOf<HTMLIonButtonElement>,
    );
    expect(botones.map((boton) => boton.textContent?.trim())).toEqual([
      'Crear cuenta',
      'Iniciar sesión',
      'Explorar sin cuenta',
    ]);
    expect(botones[0].disabled).toBe(true);
    expect(botones[1].disabled).toBe(true);
    expect(botones[2].disabled).not.toBe(true);

    botones[0].click();
    botones[1].click();
    expect(explorar).not.toHaveBeenCalled();
    expect(iniciarMovimiento).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();

    botones[2].click();
    expect(explorar).toHaveBeenCalledOnce();
    expect(iniciarMovimiento).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith('/inicio');
  });
});
