import { Component, inject } from '@angular/core';
import { NetworkService } from '../../services/network.service';

@Component({
  selector: 'app-estado-red',
  templateUrl: './estado-red.component.html',
  styleUrls: ['./estado-red.component.scss'],
  standalone: false,
})
export class EstadoRedComponent {
  private networkService = inject(NetworkService);

  conectado = this.networkService.conectado;
  tipoConexion = this.networkService.tipoConexion;
}
