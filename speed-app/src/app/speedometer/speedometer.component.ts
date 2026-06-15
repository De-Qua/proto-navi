import { NgFor } from '@angular/common';
import { Component, Input } from '@angular/core';
import { MAX_SPEED } from '../config';

@Component({
  selector: 'app-speedometer',
  standalone: true,
  imports: [NgFor],
  template: `
    <div class="gauge-wrapper">
      <svg viewBox="0 0 200 195" class="gauge-svg">
        <path
          d="M 47 153 A 75 75 0 1 1 153 153"
          fill="none"
          stroke="#333"
          stroke-width="12"
          stroke-linecap="round"
        />
        <path
          d="M 47 153 A 75 75 0 1 1 153 153"
          fill="none"
          [attr.stroke]="arcColor"
          stroke-width="12"
          stroke-linecap="round"
          [attr.stroke-dasharray]="arcDashArray"
        />
        <g *ngFor="let t of ticks; let i = index">
          <line
            [attr.x1]="t.x1" [attr.y1]="t.y1"
            [attr.x2]="t.x2" [attr.y2]="t.y2"
            stroke="#666" stroke-width="2" stroke-linecap="round"
          />
          <text
            [attr.x]="t.lx" [attr.y]="t.ly"
            fill="#ccc" font-size="12" text-anchor="middle"
            font-family="sans-serif"
          >
            {{ t.label }}
          </text>
        </g>
        <line
          x1="100" y1="100" x2="100" y2="25"
          stroke="rgba(255,87,34,0.3)" stroke-width="10"
          stroke-linecap="round"
          [attr.transform]="'rotate(' + needleAngle + ', 100, 100)'"
        />
        <line
          x1="100" y1="100" x2="100" y2="25"
          stroke="#FF5721" stroke-width="3"
          stroke-linecap="round"
          [attr.transform]="'rotate(' + needleAngle + ', 100, 100)'"
          class="needle"
        />
        <polygon
          points="100,22 95,34 105,34"
          fill="#FF5721"
          [attr.transform]="'rotate(' + needleAngle + ', 100, 100)'"
        />
        <circle cx="100" cy="100" r="8" fill="#333" stroke="#FF5721" stroke-width="2" />
        <circle cx="100" cy="100" r="3" fill="#FF5721" />
        <text
          x="100" y="172" text-anchor="middle"
          fill="#fff" font-size="32" font-weight="700"
          font-family="sans-serif"
        >
          {{ displaySpeed }}
        </text>
        <text
          x="100" y="187" text-anchor="middle"
          fill="#999" font-size="11" letter-spacing="2"
          font-family="sans-serif"
        >
          km/h
        </text>
      </svg>
    </div>
  `,
  styles: [
    `
      .gauge-wrapper {
        width: 170px;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border-radius: 16px;
        padding: 8px;
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .gauge-svg {
        width: 100%;
        height: auto;
        display: block;
      }
      .needle {
        transition: transform 0.3s ease-out;
      }
    `,
  ],
})
export class SpeedometerComponent {
  @Input() speed = 0;
  @Input() maxSpeed = MAX_SPEED;

  private readonly CX = 100;
  private readonly CY = 100;
  private readonly R = 75;
  private readonly ARC_START = (3 * Math.PI) / 4;
  private readonly ARC_SWEEP = (3 * Math.PI) / 2;
  private readonly ARC_LENGTH = this.R * this.ARC_SWEEP;

  get displaySpeed(): number {
    return Math.round(this.speed);
  }

  get speedRatio(): number {
    if (this.maxSpeed <= 0) return 0;
    return Math.min(this.speed / this.maxSpeed, 1);
  }

  get needleAngle(): number {
    const deg = 225 + this.speedRatio * 270;
    return deg > 180 ? deg - 360 : deg;
  }

  get arcColor(): string {
    const r = this.speedRatio;
    if (r < 0.4) return '#4CAF50';
    if (r < 0.7) return '#FFC107';
    return '#F44336';
  }

  get arcDashArray(): string {
    const fill = this.ARC_LENGTH * this.speedRatio;
    return `${fill} ${this.ARC_LENGTH}`;
  }

  get ticks(): { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; label: number }[] {
    const count = 7;
    const ticks = [];
    for (let i = 0; i < count; i++) {
      const p = i / (count - 1);
      const theta = this.ARC_START + p * this.ARC_SWEEP;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const x1 = this.CX + this.R * cosT;
      const y1 = this.CY + this.R * sinT;
      const innerR = this.R - 12;
      const x2 = this.CX + innerR * cosT;
      const y2 = this.CY + innerR * sinT;

      const labelR = this.R - 22;
      const lx = this.CX + labelR * cosT;
      const ly = this.CY + labelR * sinT + 5;
      const label = Math.round(p * this.maxSpeed);

      ticks.push({ x1, y1, x2, y2, lx, ly, label });
    }
    return ticks;
  }
}
