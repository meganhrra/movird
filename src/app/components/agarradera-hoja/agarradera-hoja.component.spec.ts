import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GestureController } from '@ionic/angular/lazy';
import { AgarraderaHojaComponent } from './agarradera-hoja.component';

describe('AgarraderaHojaComponent', () => {
  let fixture: ComponentFixture<AgarraderaHojaComponent>;
  const boton = () => (fixture.nativeElement as HTMLElement).querySelector('button')!;

  beforeEach(() => {
    fixture = TestBed.createComponent(AgarraderaHojaComponent);
    fixture.detectChanges();
  });

  it('se arrastra desde cualquier parte de la hoja', () => {
    const crear = vi.spyOn(TestBed.inject(GestureController), 'create');
    @Component({
      imports: [AgarraderaHojaComponent],
      template: '<section><app-agarradera-hoja /></section>',
    })
    class HojaComponent {}
    const hoja = TestBed.createComponent(HojaComponent);
    hoja.detectChanges();

    expect(crear.mock.calls[0][0].el).toBe(hoja.nativeElement.querySelector('section'));
  });

  it('al tocarla baja la hoja y al tocarla otra vez la sube', () => {
    expect(boton().getAttribute('aria-label')).toBe('Bajar el panel');
    boton().click();
    fixture.detectChanges();
    expect(fixture.componentInstance.bajada()).toBe(true);
    expect(boton().getAttribute('aria-label')).toBe('Subir el panel');
    expect(boton().getAttribute('aria-expanded')).toBe('false');

    boton().click();
    expect(fixture.componentInstance.bajada()).toBe(false);
  });

  it('se baja o se sube según hacia dónde se arrastre, sin que el clic final lo deshaga', () => {
    fixture.componentInstance['soltar'](80);
    boton().click();
    expect(fixture.componentInstance.bajada()).toBe(true);

    fixture.componentInstance['soltar'](-80);
    boton().click();
    expect(fixture.componentInstance.bajada()).toBe(false);
  });
});
