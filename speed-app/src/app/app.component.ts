import { Component, DestroyRef, inject, OnInit, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIf } from '@angular/common';
import { Subscription, interval } from 'rxjs';
import { InfoPanelComponent } from './info-panel/info-panel.component';
import { MapComponent } from './map/map.component';
import { SpeedometerComponent } from './speedometer/speedometer.component';
import { GeolocationService } from './services/geolocation.service';
import { GeofenceService } from './services/geofence.service';
import { PwaService } from './services/pwa.service';
import { GeofenceZone, UserPosition } from './models';
import {
  HEADING_WINDOW_SIZE,
  SPEED_WINDOW_SIZE,
  TRAIL_LENGTH,
  DEMO_WAYPOINTS,
} from './config';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    NgIf,
    InfoPanelComponent,
    MapComponent,
    SpeedometerComponent,
  ],
  template: `
    <div class="app-root">
      <app-info-panel
        [zone]="currentZone"
        [overLimit]="overLimit"
      />

      <div class="top-left">
        <button *ngIf="pwaService.canInstall()" class="btn-icon"
                (click)="pwaService.showInstallPrompt()" title="Install app">
          Install
        </button>
      </div>

      <main class="map-area">
        <app-map [position]="position" [zones]="zones" [heading]="smoothedHeading" [trail]="positionHistory" (zoneClicked)="onZoneClicked($event)" (trackingChanged)="onTrackingChanged($event)" />
      </main>

      <div class="bottom-left">
        <button class="btn-icon" (click)="toggleDemo()" [class.active]="demoMode"
                title="Toggle demo simulation">
          {{ demoMode ? 'Stop Demo' : 'Demo' }}
        </button>
        <div class="stats-panel">
          <div class="stats-row">
            <div class="stat">
              <span class="stat-label">Heading</span>
              <span class="stat-value">{{ smoothedHeading !== null ? smoothedHeading + '&deg;' : '--' }}</span>
            </div>
            <div class="stat">
              <span class="stat-label">Acc</span>
              <span class="stat-value">{{ accuracyDisplay }}</span>
            </div>
          </div>
          <div class="stats-row">
            <div class="stat">
              <span class="stat-label">Peak</span>
              <span class="stat-value">{{ maxSpeed }} km/h</span>
            </div>
            <div class="stat">
              <span class="stat-label">Avg</span>
              <span class="stat-value">{{ averageSpeed }} km/h</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bottom-right">
        <button *ngIf="!isTracking" class="btn-recenter" (click)="resumeTracking()" title="Re-center on position">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <circle cx="12" cy="12" r="9" stroke-width="1.5"/>
          </svg>
          Navigazione
        </button>
        <app-speedometer [speed]="currentSpeed" />
      </div>

      <div *ngIf="!geoEnabled && !demoMode" class="geo-notice">
        <p>Enable GPS or try a 10-second Demo</p>
        <button (click)="enableGeo()">Enable GPS</button>
        <button class="secondary" (click)="startDemo()">Demo Mode</button>
      </div>
    </div>
  `,
  styles: [
    `
      .app-root {
        width: 100vw;
        height: 100vh;
        position: relative;
        overflow: hidden;
        background: #000;
      }
      .map-area {
        width: 100%;
        height: 100%;
      }
      .top-left {
        position: absolute;
        top: 80px;
        left: 12px;
        z-index: 20;
      }
      .bottom-left {
        position: absolute;
        bottom: 24px;
        left: 12px;
        z-index: 20;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
      }
      .bottom-right {
        position: absolute;
        bottom: 24px;
        right: 12px;
        z-index: 20;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
      }
      .btn-recenter {
        background: #2196F3;
        color: #fff;
        border: 2px solid rgba(255,255,255,0.3);
        border-radius: 20px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 14px 6px 10px;
        font-size: 12px;
        font-family: sans-serif;
        font-weight: 600;
        box-shadow: 0 2px 8px rgba(0,0,0,0.4);
        transition: transform 0.15s;
      }
      .btn-recenter:hover {
        transform: scale(1.05);
      }
      .stats-panel {
        width: 170px;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border-radius: 10px;
        padding: 8px 0;
        border: 1px solid rgba(255, 255, 255, 0.1);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .stats-row {
        display: flex;
      }
      .stat {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
      }
      .stat-label {
        color: #999;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        font-family: sans-serif;
      }
      .stat-value {
        color: #fff;
        font-size: 14px;
        font-weight: 700;
        font-family: sans-serif;
        margin-top: 2px;
      }
      .btn-icon {
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        color: #ccc;
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 8px;
        padding: 6px 12px;
        font-size: 12px;
        cursor: pointer;
        transition: all 0.2s;
        font-family: sans-serif;
      }
      .btn-icon.active {
        background: rgba(76, 175, 80, 0.4);
        border-color: #4CAF50;
        color: #fff;
      }
      .btn-icon:hover {
        background: rgba(255, 255, 255, 0.15);
        color: #fff;
      }
      .geo-notice {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 30;
        background: rgba(0, 0, 0, 0.88);
        backdrop-filter: blur(8px);
        color: #fff;
        padding: 24px 32px;
        border-radius: 14px;
        text-align: center;
        font-family: sans-serif;
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .geo-notice p {
        margin-bottom: 14px;
        font-size: 14px;
        color: #ccc;
      }
      .geo-notice button {
        display: block;
        margin: 8px auto 0;
        padding: 10px 24px;
        background: #4CAF50;
        color: #fff;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        cursor: pointer;
        width: 100%;
        font-family: sans-serif;
      }
      .geo-notice button.secondary {
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.2);
      }
    `,
  ],
})
export class AppComponent implements OnInit {
  @ViewChild(MapComponent) mapComponent!: MapComponent;

  private geoService = inject(GeolocationService);
  private geofenceService = inject(GeofenceService);
  private destroyRef = inject(DestroyRef);
  pwaService = inject(PwaService);

  isTracking = true;
  zones: GeofenceZone[] = [];
  position: UserPosition | null = null;
  positionHistory: UserPosition[] = [];
  currentSpeed = 0;
  maxSpeed = 0;
  averageSpeed = 0;
  currentZone: GeofenceZone | null = null;
  overLimit = false;
  geoEnabled = false;
  demoMode = false;
  smoothedHeading: number | null = null;
  private zoneClickedWhileExploring: GeofenceZone | null = null;

  private positionSub: Subscription | null = null;
  private demoSub: Subscription | null = null;
  private demoTimeout: ReturnType<typeof setTimeout> | null = null;
  private demoStep = 0;
  private headingBuffer: number[] = [];
  private speedBuffer: number[] = [];
  private readonly HEADING_WINDOW = HEADING_WINDOW_SIZE;
  private readonly SPEED_WINDOW = SPEED_WINDOW_SIZE;

  private readonly demoWaypoints = DEMO_WAYPOINTS;

  get accuracyDisplay(): string {
    const acc = this.position?.accuracy;
    if (acc === null || acc === undefined) return '--';
    return '±' + Math.round(acc) + 'm';
  }

  ngOnInit(): void {
    this.geofenceService.loadZones().subscribe((zones) => {
      this.zones = zones;
      this.geoEnabled = false;
      if (navigator.geolocation) {
        this.enableGeo();
        setTimeout(() => {
          if (!this.position) {
            this.disableGeo();
            this.geoEnabled = false;
          }
        }, 5000);
      }
    });
  }

  enableGeo(): void {
    this.stopDemo();
    this.demoMode = false;
    this.geoEnabled = true;
    this.positionHistory = [];
    this.geoService.startWatching();
    this.positionSub = this.geoService.position$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((pos) => {
        if (pos) this.handleNewPosition(pos);
      });
  }

  private disableGeo(): void {
    this.positionSub?.unsubscribe();
    this.positionSub = null;
    this.geoService.stopWatching();
  }

  startDemo(): void {
    this.disableGeo();
    this.demoMode = true;
    this.demoStep = 0;
    this.speedBuffer = [];
    this.headingBuffer = [];
    this.positionHistory = [];

      this.demoTimeout = setTimeout(() => {
        this.stopDemo();
      }, 20000);
    this.demoSub = interval(1400)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const wp =
          this.demoWaypoints[
            this.demoStep % this.demoWaypoints.length
          ];
        this.demoStep++;
        this.handleNewPosition({
          lat: wp[0],
          lng: wp[1],
          speed: wp[2] / 3.6,
          heading: wp[3],
          accuracy: 8,
          timestamp: Date.now(),
        });
      });
  }

  private stopDemo(): void {
    if (this.demoTimeout) {
      clearTimeout(this.demoTimeout);
      this.demoTimeout = null;
    }
    this.demoSub?.unsubscribe();
    this.demoSub = null;
    this.demoMode = false;
    this.geoEnabled = false;
  }

  onZoneClicked(zone: GeofenceZone): void {
    this.currentZone = zone;
    this.overLimit = this.currentSpeed > zone.speedLimit;
    if (!this.isTracking) {
      this.zoneClickedWhileExploring = zone;
    }
  }

  onTrackingChanged(tracking: boolean): void {
    this.isTracking = tracking;
  }

  resumeTracking(): void {
    this.isTracking = true;
    this.zoneClickedWhileExploring = null;
    this.mapComponent?.resumeTracking();
  }

  toggleDemo(): void {
    if (this.demoMode) {
      this.stopDemo();
      this.enableGeo();
    } else {
      this.startDemo();
    }
  }

  private handleNewPosition(pos: UserPosition): void {
    this.position = pos;
    this.positionHistory = [...this.positionHistory.slice(1 - TRAIL_LENGTH), { ...pos }];
    this.currentSpeed = pos.speed ? Math.round(pos.speed * 3.6) : 0;

    if (this.currentSpeed > this.maxSpeed) {
      this.maxSpeed = this.currentSpeed;
    }

    this.speedBuffer.push(this.currentSpeed);
    if (this.speedBuffer.length > this.SPEED_WINDOW) {
      this.speedBuffer.shift();
    }
    this.averageSpeed = Math.round(
      this.speedBuffer.reduce((a, b) => a + b, 0) / this.speedBuffer.length
    );

    if (!this.zoneClickedWhileExploring) {
      this.currentZone = this.geofenceService.pointToZone(
        pos.lat,
        pos.lng,
        this.zones
      );
      this.overLimit =
        !!this.currentZone &&
        this.currentSpeed > this.currentZone.speedLimit;
    }

    this.smoothedHeading = this.smoothHeading(pos.heading);
  }

  private smoothHeading(heading: number | null): number | null {
    if (heading === null) return null;
    this.headingBuffer.push(heading);
    if (this.headingBuffer.length > this.HEADING_WINDOW) {
      this.headingBuffer.shift();
    }
    let sumSin = 0;
    let sumCos = 0;
    for (const h of this.headingBuffer) {
      const rad = (h * Math.PI) / 180;
      sumSin += Math.sin(rad);
      sumCos += Math.cos(rad);
    }
    const mean = Math.atan2(sumSin, sumCos) * (180 / Math.PI);
    return Math.round((mean + 360) % 360);
  }
}
