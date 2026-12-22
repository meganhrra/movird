import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';

type Paso = 'buscando' | 'encontrado' | 'guardado';

@Component({
  selector: 'app-escena-bienvenida',
  standalone: true,
  template: `
    <div class="escena" [class]="paso()" [style.--escala]="escala()" aria-hidden="true">
      <img class="aro" src="assets/bienvenida/aro.svg" alt="" />
      <img class="lineas" src="assets/bienvenida/lineas.svg" alt="" />
      <img class="calle calle-buscando" src="assets/bienvenida/calle.svg" alt="" />
      <img class="calle calle-encontrado" src="assets/bienvenida/calle-encontrado.svg" alt="" />
      <img class="calle calle-guardado" src="assets/bienvenida/calle-guardado.svg" alt="" />
      <span class="parqueo parqueo-1">P</span>
      <span class="parqueo parqueo-2">P</span>
      <span class="parqueo parqueo-3">P</span>
      <img class="brillo" src="assets/bienvenida/brillo.svg" alt="" />
      <img class="onda onda-buscando" src="assets/bienvenida/onda.svg" alt="" />
      <img class="onda onda-encontrado" src="assets/bienvenida/onda-encontrado.svg" alt="" />
      <div class="pin"><img src="assets/bienvenida/pin.svg" alt="" /></div>
      <div class="tarjeta">
        <span class="caja-icono">
          <img class="icono-buscando" src="assets/bienvenida/buscar.svg" alt="" />
          <img class="icono-encontrado" src="assets/bienvenida/auto.svg" alt="" />
          <img class="icono-guardado" src="assets/bienvenida/favorito.svg" alt="" />
        </span>
        <div class="textos">
          <strong>{{ titulo() }}</strong>
          <small>{{ detalle() }}</small>
        </div>
        @if (paso() === 'encontrado') {
          <span class="confirmada"><img src="assets/bienvenida/punto.svg" alt="" />Confirmada</span>
        }
      </div>
    </div>
  `,
  styleUrl: './escena-bienvenida.component.scss',
})
export class EscenaBienvenidaComponent {
  protected paso = signal<Paso>('buscando');
  protected escala = signal(1);
  private host = inject(ElementRef<HTMLElement>).nativeElement;
  private destruir = inject(DestroyRef);
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    afterNextRender(() => {
      const ajustar = () => {
        const { width, height } = this.host.getBoundingClientRect();
        if (width && height) this.escala.set(Math.min(1, width / 412, height / 520));
      };
      ajustar();
      const observador = new ResizeObserver(ajustar);
      observador.observe(this.host);
      const reducido = matchMedia('(prefers-reduced-motion: reduce)');
      const ajustarMovimiento = () => {
        clearTimeout(this.temporizador);
        this.paso.set('buscando');
        if (!reducido.matches) this.programar('encontrado', 1600);
      };
      ajustarMovimiento();
      reducido.addEventListener('change', ajustarMovimiento);
      this.destruir.onDestroy(() => {
        observador.disconnect();
        reducido.removeEventListener('change', ajustarMovimiento);
        clearTimeout(this.temporizador);
      });
    });
  }

  private programar(paso: Paso, demora: number) {
    this.temporizador = setTimeout(() => {
      this.paso.set(paso);
      if (paso === 'encontrado') this.programar('guardado', 2200);
      else if (paso === 'guardado') this.programar('buscando', 2200);
      else this.programar('encontrado', 1600);
    }, demora);
  }

  protected titulo() {
    return {
      buscando: 'Buscando parqueos',
      encontrado: 'Parqueo Centro',
      guardado: 'Guardado en favoritos',
    }[this.paso()];
  }

  protected detalle() {
    return {
      buscando: 'Cerca de ti, en Santiago',
      encontrado: '0.5 km · RD$ 100/h',
      guardado: 'Lo tienes a mano cuando lo necesites',
    }[this.paso()];
  }
}
