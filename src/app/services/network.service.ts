import { Injectable } from '@angular/core';
import { Network } from '@capacitor/network';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class NetworkService {
  private connectedSubject = new BehaviorSubject<boolean>(true);

  connected$ = this.connectedSubject.asObservable();

  constructor() {
    Network.getStatus().then((status) => {
      this.connectedSubject.next(status.connected);
    });

    Network.addListener('networkStatusChange', (status) => {
      this.connectedSubject.next(status.connected);
    });
  }
}