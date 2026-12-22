import { Injectable, inject } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

@Injectable({
  providedIn: 'root',
})
export class AlmacenamientoService {
  private storage = inject(Storage);

  // Ionic pide llamar a create() una sola vez; los demás métodos esperan a que termine
  private listo = this.storage.create();

  async obtener<T>(clave: string): Promise<T | null> {
    const storage = await this.listo;
    return storage.get(clave);
  }

  async guardar<T>(clave: string, valor: T): Promise<void> {
    const storage = await this.listo;
    await storage.set(clave, valor);
  }

  async borrarTodo(): Promise<void> {
    const storage = await this.listo;
    await storage.clear();
  }
}
