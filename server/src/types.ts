export type Agency = 'DTC' | 'DIMTS';

export interface Vehicle {
  id: string;
  route_id: string;
  route_name?: string;
  agency?: Agency;
  lat: number;
  lon: number;
  speed_kmh: number;
  bearing_deg: number;
  last_ping_ts: number;
  stale: boolean;
}

export interface Snapshot {
  feed_ts: number;
  vehicles: Vehicle[];
}
