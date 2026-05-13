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
    const parts = line.split(',');
    const agency_id = parts[0]?.trim();
    const route_id = parts[1]?.trim();
    const long_name = parts[2]?.trim() ?? '';
    const short_name = parts[3]?.trim() ?? '';
    if (!route_id) continue;
    if (agency_id !== 'DTC' && agency_id !== 'DIMTS') continue;
    routes.set(route_id, {
      agency: agency_id as Agency,
      route_short_name: short_name,
      route_long_name: long_name,
    });
  }
  console.log(`loaded ${routes.size} routes`);
}

export function getRouteMeta(route_id: string): RouteMeta | undefined {
  return routes.get(route_id);
}
