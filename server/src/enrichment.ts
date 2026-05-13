import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Agency } from './types.js';

interface RouteMeta { agency: Agency; route_short_name: string; route_long_name: string; }

const routes = new Map<string, RouteMeta>();

export function loadRoutes(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const path = join(here, '..', 'data', 'routes.txt');
  const text = readFileSync(path, 'utf8');
  const lines = text.split('\n');
  // header: agency_id,route_id,route_long_name,route_short_name,route_type
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const [agency_id, route_id, long_name, short_name] = line.split(',');
    if (!route_id) continue;
    if (agency_id !== 'DTC' && agency_id !== 'DIMTS') continue;
    routes.set(route_id, {
      agency: agency_id,
      route_short_name: short_name ?? '',
      route_long_name: long_name ?? '',
    });
  }
  console.log(`loaded ${routes.size} routes`);
}

export function getRouteMeta(route_id: string): RouteMeta | undefined {
  return routes.get(route_id);
}
