import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Filtros, SIN_FILTROS } from '../../data/parqueos';
import { HojaFiltrosComponent } from './hoja-filtros.component';

// El contenido de la hoja solo existe cuando Ionic la abre, y eso no pasa en jsdom.
// Aquí se prueba lo que la hoja decide; lo visual se revisa con capturas
describe('HojaFiltrosComponent', () => {
  let fixture: ComponentFixture<HojaFiltrosComponent>;
  let cambios: Partial<Filtros>[];

  beforeEach(() => {
    fixture = TestBed.createComponent(HojaFiltrosComponent);
    fixture.componentRef.setInput('abierta', false);
    fixture.componentRef.setInput('filtros', SIN_FILTROS);
    fixture.componentRef.setInput('cantidad', 5);
    cambios = [];
    fixture.componentInstance.cambiar.subscribe((c) => cambios.push(c));
    fixture.detectChanges();
  });

  it('solo acepta los tipos de parqueo que existen', () => {
    const hoja = fixture.componentInstance as unknown as { elegirTipo(v?: string): void };

    hoja.elegirTipo('Privado');
    hoja.elegirTipo('otro');
    hoja.elegirTipo(undefined);

    expect(cambios).toEqual([{ tipo: 'Privado' }]);
  });
});
