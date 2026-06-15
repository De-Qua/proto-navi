import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import OSM from 'ol/source/OSM';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import Polygon from 'ol/geom/Polygon';
import LineString from 'ol/geom/LineString';
import { Style, Fill, Stroke, Circle as CircleStyle } from 'ol/style';
import { fromLonLat } from 'ol/proj';
import { GeofenceZone, UserPosition } from '../models';
import { CONE_HALF_ANGLE, CONE_LENGTH, CONE_STEPS, TRAIL_INTERPOLATION_STEPS } from '../config';

@Component({
  selector: 'app-map',
  standalone: true,
  template: '<div #mapContainer class="map-container"></div>',
  styles: [
    `
      .map-container {
        width: 100%;
        height: 100%;
      }
    `,
  ],
})
export class MapComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef;

  @Input() set position(pos: UserPosition | null) {
    this.updatePosition(pos);
  }

  @Input() set zones(zones: GeofenceZone[]) {
    this.updateZones(zones);
  }

  @Input() set heading(heading: number | null) {
    this.updateHeading(heading);
  }

  @Input() set trail(positions: UserPosition[]) {
    this.updateTrail(positions);
  }

  @Output() zoneClicked = new EventEmitter<GeofenceZone>();
  @Output() trackingChanged = new EventEmitter<boolean>();

  private zonesList: GeofenceZone[] = [];
  private tracking = true;
  private map!: Map;
  private view!: View;
  private userFeature = new Feature();
  private userSource = new VectorSource({ features: [this.userFeature] });
  private zoneSource = new VectorSource();
  private trailSource = new VectorSource();

  private coneFeature = new Feature();
  private coneSource = new VectorSource({ features: [this.coneFeature] });

  private currentCoord: number[] | null = null;
  private currentHeading: number | null = null;
  private visualCoord: number[] | null = null;
  private dotAnimFrameId: number | null = null;

  ngAfterViewInit(): void {
    const userStyle = new Style({
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({ color: '#2196F3' }),
        stroke: new Stroke({ color: '#fff', width: 3 }),
      }),
    });
    this.userFeature.setStyle(userStyle);

    this.view = new View({
      center: fromLonLat([12.35, 45.44]),
      zoom: 19,
    });

    this.map = new Map({
      target: this.mapContainer.nativeElement,
      layers: [
        new TileLayer({ source: new OSM() }),
        new VectorLayer({
          source: this.zoneSource,
          style: (f) => this.zoneStyle(f as Feature),
        }),
        new VectorLayer({ source: this.trailSource }),
        new VectorLayer({ source: this.coneSource }),
        new VectorLayer({ source: this.userSource }),
      ],
      view: this.view,
      controls: [],
    });

    this.map.on('click', (evt) => {
      this.map.forEachFeatureAtPixel(evt.pixel, (feature) => {
        const idx = (feature as Feature).get('zoneIdx');
        if (idx !== undefined && this.zonesList[idx]) {
          this.zoneClicked.emit(this.zonesList[idx]);
          return true;
        }
        return false;
      });
    });

    this.map.on('pointerdrag', () => {
      if (this.tracking) {
        this.tracking = false;
        this.trackingChanged.emit(false);
      }
    });
  }

  resumeTracking(): void {
    if (!this.tracking && this.currentCoord) {
      this.tracking = true;
      this.trackingChanged.emit(true);
      this.view.animate({ center: this.currentCoord.slice(), duration: 500 });
    }
  }

  private updatePosition(pos: UserPosition | null): void {
    if (!pos || !this.map) return;
    const newCoord = fromLonLat([pos.lng, pos.lat]);
    const oldCoord = this.currentCoord;
    this.currentCoord = newCoord;

    if (oldCoord) {
      this.animateDot(oldCoord, newCoord);
    } else {
      this.visualCoord = newCoord;
      this.userFeature.setGeometry(new Point(newCoord));
      this.updateCone();
    }

    if (this.tracking) {
      this.view.animate({ center: newCoord.slice(), duration: 500 });
    }
  }

  private updateHeading(heading: number | null): void {
    if (!this.view) return;
    this.currentHeading = heading;
    if (heading !== null && this.tracking) {
      this.view.animate({
        rotation: (-heading * Math.PI) / 180,
        duration: 500,
      });
    }
    this.updateCone();
  }

  private updateCone(): void {
    const coord = this.visualCoord ?? this.currentCoord;
    if (!coord || this.currentHeading === null) {
      this.coneFeature.setGeometry(undefined);
      return;
    }

    const cx = coord[0];
    const cy = coord[1];
    const halfAngle = CONE_HALF_ANGLE;
    const length = CONE_LENGTH;
    const steps = CONE_STEPS;
    const headingRad = (this.currentHeading * Math.PI) / 180;
    const halfRad = (halfAngle * Math.PI) / 180;

    const coords: number[][] = [[cx, cy]];
    for (let i = 0; i <= steps; i++) {
      const t = -halfRad + (i / steps) * 2 * halfRad;
      coords.push([
        cx + length * Math.sin(headingRad + t),
        cy + length * Math.cos(headingRad + t),
      ]);
    }

    this.coneFeature.setGeometry(new Polygon([coords]));
    this.coneFeature.setStyle(
      new Style({
        fill: new Fill({ color: 'rgba(33, 150, 243, 0.10)' }),
        stroke: new Stroke({ color: 'rgba(33, 150, 243, 0.45)', width: 2 }),
      })
    );
  }

  private updateZones(zones: GeofenceZone[]): void {
    if (!this.zoneSource) return;
    this.zoneSource.clear();
    this.zonesList = zones;
    for (let i = 0; i < zones.length; i++) {
      const zone = zones[i];
      const coords = [zone.polygon.map(([lat, lng]) => fromLonLat([lng, lat]))];
      const feature = new Feature(new Polygon(coords));
      feature.set('color', zone.color);
      feature.set('zoneIdx', i);
      this.zoneSource.addFeature(feature);
    }
  }

  private updateTrail(positions: UserPosition[]): void {
    if (!this.trailSource) return;
    this.trailSource.clear();
    const count = positions.length;
    if (count < 2) return;

    const coords = positions.map((p) => fromLonLat([p.lng, p.lat]));
    const segmentCount = count - 1;

    for (let i = 0; i < segmentCount; i++) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(count - 1, i + 2)];

      const smooth = catmullRom(p0, p1, p2, p3, TRAIL_INTERPOLATION_STEPS);

      const ratio = segmentCount > 0 ? i / segmentCount : 0;
      const opacity = 0.05 + ratio * 0.65;
      const segment = new Feature(new LineString(smooth));
      segment.setStyle(
        new Style({
          stroke: new Stroke({
            color: `rgba(33, 150, 243, ${opacity.toFixed(2)})`,
            width: 4,
            lineDash: [8, 6],
          }),
        })
      );
      this.trailSource.addFeature(segment);
    }
  }

  private zoneStyle(feature: Feature): Style {
    const color = feature.get('color') || 'rgba(0,0,0,0.1)';
    return new Style({
      fill: new Fill({ color }),
      stroke: new Stroke({ color: '#555', width: 2 }),
    });
  }

  private animateDot(from: number[], to: number[]): void {
    if (this.dotAnimFrameId !== null) {
      cancelAnimationFrame(this.dotAnimFrameId);
    }

    const startTime = performance.now();
    const duration = 400;

    const step = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const x = from[0] + (to[0] - from[0]) * ease;
      const y = from[1] + (to[1] - from[1]) * ease;

      this.visualCoord = [x, y];
      this.userFeature.setGeometry(new Point([x, y]));
      this.updateCone();

      if (t < 1) {
        this.dotAnimFrameId = requestAnimationFrame(step);
      } else {
        this.visualCoord = null;
        this.dotAnimFrameId = null;
      }
    };

    this.dotAnimFrameId = requestAnimationFrame(step);
  }

  ngOnDestroy(): void {
    if (this.dotAnimFrameId !== null) {
      cancelAnimationFrame(this.dotAnimFrameId);
    }
    if (this.map) this.map.setTarget(undefined);
  }
}

function catmullRom(
  p0: number[],
  p1: number[],
  p2: number[],
  p3: number[],
  steps: number
): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const t2 = t * t;
    const t3 = t2 * t;
    pts.push([
      0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ]);
  }
  return pts;
}
