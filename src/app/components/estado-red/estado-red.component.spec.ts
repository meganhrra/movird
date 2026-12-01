import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular/lazy';

import { EstadoRedComponent } from './estado-red.component';

describe('EstadoRedComponent', () => {
  let component: EstadoRedComponent;
  let fixture: ComponentFixture<EstadoRedComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EstadoRedComponent],
      imports: [IonicModule.forRoot()],
    });

    fixture = TestBed.createComponent(EstadoRedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
