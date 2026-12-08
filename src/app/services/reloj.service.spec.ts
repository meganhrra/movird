import { TestBed } from '@angular/core/testing';
import { RelojService } from './reloj.service';

describe('RelojService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 21, 59, 30));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cambia la hora al empezar cada minuto', () => {
    const reloj = TestBed.inject(RelojService);
    expect(reloj.ahora().getMinutes()).toBe(59);

    vi.advanceTimersByTime(29_999);
    expect(reloj.ahora().getMinutes()).toBe(59);

    vi.advanceTimersByTime(1);
    expect(reloj.ahora().getHours()).toBe(22);
    expect(reloj.ahora().getMinutes()).toBe(0);

    vi.advanceTimersByTime(60_000);
    expect(reloj.ahora().getMinutes()).toBe(1);
  });

  it('al volver a la app pone la hora al día sin esperar al siguiente minuto', () => {
    const reloj = TestBed.inject(RelojService);
    // La app estuvo en segundo plano 10 minutos: el temporizador no corrió
    vi.setSystemTime(new Date(2026, 11, 8, 22, 9, 40));

    document.dispatchEvent(new Event('visibilitychange'));

    expect(reloj.ahora().getHours()).toBe(22);
    expect(reloj.ahora().getMinutes()).toBe(9);
  });

  it('al destruirse deja de contar y de escuchar', () => {
    const reloj = TestBed.inject(RelojService);
    TestBed.resetTestingModule();

    vi.advanceTimersByTime(5 * 60_000);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(reloj.ahora().getHours()).toBe(21);
    expect(reloj.ahora().getMinutes()).toBe(59);
  });
});
