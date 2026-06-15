import { Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';
import { GeofenceZone } from '../models';

@Component({
  selector: 'app-info-panel',
  standalone: true,
  imports: [NgIf],
  template: `
    <div class="topbar">
      <ng-container *ngIf="zone; else noZone">
        <div class="row row-primary">
          <span class="tag zone-name">{{ zone.name }}</span>
          <span class="tag tag-primary">Limite: {{ zone.speedLimit }} km/h</span>
          <span class="tag tag-rowing" *ngIf="zone.rowing === 'Rio Blu'">solo barche A REMI</span>
        </div>
        <div class="row">
          <span class="tag" *ngIf="zone.maxWidth > 0">Larghezza max: {{ zone.maxWidth }}m</span>
          <span class="tag" *ngIf="zone.lengthM > 0">Lunghezza: {{ zone.lengthM }}m</span>
          <span class="tag" *ngIf="zone.tipo">Tipo: {{ zone.tipo }}</span>
          <span class="tag" *ngIf="zone.competenza">Competenza: {{ zone.competenza }}</span>
          <span class="tag" *ngIf="zone.codice">Codice: {{ zone.codice }}</span>
        </div>
        <div class="row" *ngIf="zone.limitDimension || zone.notAllowed || zone.policy || zone.rowing || zone.other">
          <span class="tag" *ngIf="zone.limitDimension">Limite dimensioni: {{ zone.limitDimension }}</span>
          <span class="tag" *ngIf="zone.notAllowed">Divieto: {{ zone.notAllowed }}</span>
          <span class="tag" *ngIf="zone.policy">Ordinanza: {{ zone.policy }}</span>
          <span class="tag" *ngIf="zone.rowing">Remi: {{ zone.rowing }}</span>
          <span class="tag" *ngIf="zone.other">Altro: {{ zone.other }}</span>
        </div>
        <div class="row" *ngIf="zone.depthCount > 0">
          <span class="tag">Prof. min: {{ depthMinDisplay }}</span>
          <span class="tag">Prof. max: {{ depthMaxDisplay }}</span>
          <span class="tag">Prof. media: {{ depthMeanDisplay }}</span>
          <span class="tag">Punti profondità: {{ zone.depthCount }}</span>
        </div>
      </ng-container>
      <ng-template #noZone>
        <div class="row">
          <span class="tag muted">Nessuna zona</span>
        </div>
      </ng-template>
    </div>
  `,
  styles: [
    `
      .topbar {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        z-index: 20;
        background: rgba(0, 0, 0, 0.75);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding: 6px 12px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-family: sans-serif;
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .row-primary {
        align-items: center;
      }
      .tag {
        display: inline-block;
        background: rgba(255, 255, 255, 0.08);
        color: #ddd;
        font-size: 11px;
        padding: 3px 8px;
        border-radius: 4px;
        white-space: nowrap;
        letter-spacing: 0.3px;
      }
      .zone-name {
        background: rgba(33, 150, 243, 0.2);
        color: #90CAF9;
        font-weight: 700;
        font-size: 12px;
      }
      .tag-primary {
        background: rgba(33, 150, 243, 0.2);
        color: #90CAF9;
        font-weight: 700;
      }
      .tag-rowing {
        background: rgba(255, 193, 7, 0.2);
        color: #FFD54F;
        font-weight: 700;
      }
      .muted {
        color: #666;
        font-size: 11px;
      }
    `,
  ],
})
export class InfoPanelComponent {
  @Input() zone: GeofenceZone | null = null;
  @Input() overLimit = false;

  get depthMinDisplay(): string {
    if (!this.zone) return '';
    return this.zone.depthMin.toFixed(1) + 'm';
  }

  get depthMaxDisplay(): string {
    if (!this.zone) return '';
    return this.zone.depthMax.toFixed(1) + 'm';
  }

  get depthMeanDisplay(): string {
    if (!this.zone) return '';
    return this.zone.depthMean.toFixed(1) + 'm';
  }
}
