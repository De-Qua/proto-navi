export interface UserPosition {
  lat: number;
  lng: number;
  speed: number | null;
  heading: number | null;
  accuracy: number;
  timestamp: number;
}

export interface GeofenceZone {
  id: string;
  name: string;
  speedLimit: number;
  color: string;
  maxWidth: number;
  lengthM: number;
  policy: string;
  notAllowed: string;
  limitDimension: string;
  rowing: string;
  other: string;
  tipo: string;
  competenza: string;
  codice: string;
  depthMin: number;
  depthMax: number;
  depthMean: number;
  depthCount: number;
  polygon: [number, number][];
}
