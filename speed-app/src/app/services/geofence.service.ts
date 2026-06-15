import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { GeofenceZone } from '../models';

function str(v: unknown): string {
  if (v === null || v === undefined || v === '<Null>') return '';
  return String(v);
}

interface GeoProps {
  name?: string;
  speedLimit?: number;
  color?: string;
  max_width?: number;
  length_m?: number;
  depth_min?: number;
  depth_max?: number;
  depth_mean?: number;
  depth_count?: number;
  policy?: string;
  not_allowed?: string;
  limit_dimension?: string;
  rowing?: string;
  other?: string;
  tipo?: string;
  competenza?: string;
  codice?: string;
  [key: string]: unknown;
}

interface GeoFeature {
  type: 'Feature';
  properties: GeoProps;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

interface GeoFC {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

@Injectable({ providedIn: 'root' })
export class GeofenceService {
  private http = inject(HttpClient);
  private zonesCache$: Observable<GeofenceZone[]> | null = null;

  loadZones(): Observable<GeofenceZone[]> {
    if (!this.zonesCache$) {
      this.zonesCache$ = this.http
        .get<GeoFC>('assets/zones/zones.geojson')
        .pipe(
          map((fc) => this.parseGeoJSON(fc)),
          shareReplay(1)
        );
    }
    return this.zonesCache$;
  }

  private parseGeoJSON(fc: GeoFC): GeofenceZone[] {
    return fc.features
      .filter((f) => f.geometry?.type === 'Polygon')
      .map((f, i) => {
        const rawRing = f.geometry.coordinates[0];
        const ring =
          rawRing.length > 0 && Array.isArray(rawRing[0]) && Array.isArray(rawRing[0][0])
            ? (rawRing as unknown as number[][][]).map((p) => p[0])  // [[lng,lat]] → [lng,lat]
            : (rawRing as number[][]);
        const color =
          f.properties.color || this.getColorForSpeed(f.properties.speedLimit ?? 10);
        const p = f.properties;
        return {
          id: `zone-${i}`,
          name: p.name || `Zone ${i}`,
          speedLimit: p.speedLimit ?? 10,
          color,
          maxWidth: p.max_width ?? 0,
          lengthM: p.length_m ?? 0,
          policy: str(p.policy),
          notAllowed: str(p.not_allowed),
          limitDimension: str(p.limit_dimension),
          rowing: str(p.rowing),
          other: str(p.other),
          tipo: str(p.tipo),
          competenza: str(p.competenza),
          codice: str(p.codice),
          depthMin: p.depth_min ?? 0,
          depthMax: p.depth_max ?? 0,
          depthMean: p.depth_mean ?? 0,
          depthCount: p.depth_count ?? 0,
          polygon: ring.map(([lng, lat]) => [lat, lng] as [number, number]),
        };
      });
  }

  private getColorForSpeed(speed: number): string {
    if (speed <= 6) return 'rgba(76, 175, 80, 0.25)';
    if (speed <= 10) return 'rgba(255, 193, 7, 0.25)';
    return 'rgba(244, 67, 54, 0.25)';
  }

  pointToZone(
    lat: number,
    lng: number,
    zones: GeofenceZone[]
  ): GeofenceZone | null {
    for (const zone of zones) {
      if (this.isPointInPolygon([lat, lng], zone.polygon)) {
        return zone;
      }
    }
    return null;
  }

  private isPointInPolygon(
    point: [number, number],
    polygon: [number, number][]
  ): boolean {
    const [x, y] = point;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i];
      const [xj, yj] = polygon[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }
}
