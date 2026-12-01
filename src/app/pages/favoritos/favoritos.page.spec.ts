import { ComponentFixture, TestBed } from '@angular/core/testing';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { FavoritosPage } from './favoritos.page';

describe('FavoritosPage', () => {
  let component: FavoritosPage;
  let fixture: ComponentFixture<FavoritosPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [proveerAlmacenamientoFalso()],
    });
    fixture = TestBed.createComponent(FavoritosPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
