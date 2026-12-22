import { AfterViewInit, Component, ElementRef, OnDestroy, inject, model } from '@angular/core';
import { Gesture, GestureController } from '@ionic/angular/lazy';

// Rayita de arriba de una hoja: se arrastra, o se toca, para bajarla y ver más mapa. Qué parte
// se esconde lo decide la pantalla con .plegable
@Component({
  selector: 'app-agarradera-hoja',
  standalone: true,
  template: `<button
    type="button"
    [attr.aria-label]="bajada() ? 'Subir el panel' : 'Bajar el panel'"
    [attr.aria-expanded]="!bajada()"
    (click)="alternar()"
  ></button>`,
  styleUrls: ['./agarradera-hoja.component.scss'],
})
export class AgarraderaHojaComponent implements AfterViewInit, OnDestroy {
  readonly bajada = model(false);
  private elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gestos = inject(GestureController);
  private gesto?: Gesture;
  private recienArrastrada = false;

  ngAfterViewInit() {
    // En el constructor todavía no está dentro de la hoja
    const hoja = this.elemento.parentElement;
    if (!hoja) return;
    this.gesto = this.gestos.create({
      el: hoja,
      gestureName: 'hoja-mapa',
      direction: 'y',
      threshold: 10,
      onEnd: ({ deltaY }) => this.soltar(deltaY),
    });
    this.gesto.enable();
  }

  ngOnDestroy() {
    this.gesto?.destroy();
  }

  protected soltar(deltaY: number) {
    this.bajada.set(deltaY > 0);
    // Con el ratón, soltar sobre la rayita también cuenta como un clic
    this.recienArrastrada = true;
    setTimeout(() => (this.recienArrastrada = false));
  }

  protected alternar() {
    if (!this.recienArrastrada) this.bajada.update((bajada) => !bajada);
  }
}
