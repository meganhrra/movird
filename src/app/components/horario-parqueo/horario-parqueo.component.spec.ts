import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PARQUEOS } from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';
import { HorarioParqueoComponent } from './horario-parqueo.component';

describe('HorarioParqueoComponent', () => {
  let fixture: ComponentFixture<HorarioParqueoComponent>;
  let reloj: RelojService;

  const texto = () =>
    (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim();
  const estado = () => fixture.nativeElement.querySelector('.estado') as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(HorarioParqueoComponent);
    reloj = TestBed.inject(RelojService);
    reloj.ahora.set(new Date(2026, 11, 8, 21, 59));
    fixture.componentRef.setInput('parqueo', PARQUEOS[1]); // 7:00 a. m. – 10:00 p. m.
    fixture.detectChanges();
  });

  it('dice hasta qué hora está abierto', () => {
    expect(texto()).toBe('Abierto hasta las 10:00 p. m.');
    expect(estado().classList).not.toContain('cerrado');
  });

  it('cambia a cerrado cuando llega la hora, sin salir de la pantalla', () => {
    reloj.ahora.set(new Date(2026, 11, 8, 22, 0));
    fixture.detectChanges();

    expect(texto()).toBe('Cerrado hasta las 7:00 a. m.');
    expect(estado().classList).toContain('cerrado');
  });
});
