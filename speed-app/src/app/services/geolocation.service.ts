import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { UserPosition } from '../models';

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private positionSubject = new BehaviorSubject<UserPosition | null>(null);
  private watchId: number | null = null;

  get position$(): Observable<UserPosition | null> {
    return this.positionSubject.asObservable();
  }

  startWatching(ngZone?: NgZone): void {
    if (!navigator.geolocation) {
      console.error('Geolocation not supported');
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const value: UserPosition = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        };
        if (ngZone) {
          ngZone.run(() => this.positionSubject.next(value));
        } else {
          this.positionSubject.next(value);
        }
      },
      (err) => console.error('Geolocation error:', err.message, err.code),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 500 }
    );
  }

  stopWatching(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }
}
