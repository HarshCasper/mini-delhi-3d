// pulls PM2.5 from open-meteo across a Delhi NCR grid every 15 min.
// converts to CPCB AQI bands so the dome reads like every Delhi air-quality dashboard.

interface Station { lat: number; lon: number; name: string; }

// 21 sampling points covering NCR — roughly aligned with major CPCB monitor neighborhoods.
const STATIONS: Station[] = [
  { lat: 28.628, lon: 77.241, name: 'ITO' },
  { lat: 28.5946, lon: 77.0814, name: 'Dwarka' },
  { lat: 28.6692, lon: 77.4538, name: 'Anand Vihar' },
  { lat: 28.7041, lon: 77.1025, name: 'Rohini' },
  { lat: 28.5355, lon: 77.391, name: 'Noida Sector 62' },
  { lat: 28.4595, lon: 77.0266, name: 'Gurugram' },
  { lat: 28.6517, lon: 77.2219, name: 'Lodhi Road' },
  { lat: 28.5733, lon: 77.2222, name: 'R K Puram' },
  { lat: 28.7383, lon: 77.0822, name: 'Bawana' },
  { lat: 28.566, lon: 77.121, name: 'IGI Airport' },
  { lat: 28.6315, lon: 77.2167, name: 'Connaught Place' },
  { lat: 28.7194, lon: 77.2417, name: 'Burari Crossing' },
  { lat: 28.6814, lon: 77.3025, name: 'Shahdara' },
  { lat: 28.5505, lon: 77.2516, name: 'Sri Aurobindo Marg' },
  { lat: 28.6469, lon: 77.0883, name: 'Nangloi' },
  { lat: 28.6692, lon: 77.1311, name: 'Wazirpur' },
  { lat: 28.6792, lon: 77.4847, name: 'Vivek Vihar' },
  { lat: 28.6128, lon: 77.2773, name: 'Mandir Marg' },
  { lat: 28.7517, lon: 77.1175, name: 'Narela' },
  { lat: 28.4961, lon: 77.0851, name: 'Vasant Kunj' },
  { lat: 28.4089, lon: 77.3178, name: 'Faridabad Sec-30' },
];

export interface AqiReading {
  lat: number;
  lon: number;
  name: string;
  pm25: number;
  pm10: number;
  aqi: number;
  category: string;
  category_color: string;
  ts: number;
}

let latest: AqiReading[] = [];
let lastUpdated = 0;
let firstPoll: Promise<void> | null = null;

function runFirstPoll(): Promise<void> {
  firstPoll = pollAqi().finally(() => {
    if (!isAqiReady()) firstPoll = null;
  });
  return firstPoll;
}

// CPCB AQI sub-index from PM2.5 (μg/m³, 24h average — we treat current as proxy)
function pm25ToAqi(pm: number): { aqi: number; category: string; color: string } {
  const bands: Array<[number, number, number, number, string, string]> = [
    [0, 30, 0, 50, 'Good', '#00E400'],
    [31, 60, 51, 100, 'Satisfactory', '#FFFF00'],
    [61, 90, 101, 200, 'Moderate', '#FF7E00'],
    [91, 120, 201, 300, 'Poor', '#FF0000'],
    [121, 250, 301, 400, 'Very Poor', '#8F3F97'],
    [251, 500, 401, 500, 'Severe', '#7E0023'],
  ];
  for (const [plo, phi, alo, ahi, label, color] of bands) {
    if (pm <= phi) {
      const t = (pm - plo) / Math.max(1, phi - plo);
      return { aqi: Math.round(alo + t * (ahi - alo)), category: label, color };
    }
  }
  return { aqi: 500, category: 'Severe', color: '#7E0023' };
}

async function fetchOne(s: Station): Promise<AqiReading | null> {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${s.lat}&longitude=${s.lon}&current=pm2_5,pm10`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const j: any = await res.json();
    const pm25 = Number(j?.current?.pm2_5);
    const pm10 = Number(j?.current?.pm10 ?? 0);
    if (!Number.isFinite(pm25)) return null;
    const { aqi, category, color } = pm25ToAqi(pm25);
    return {
      lat: s.lat, lon: s.lon, name: s.name,
      pm25, pm10, aqi, category, category_color: color,
      ts: Math.floor(Date.now() / 1000),
    };
  } catch {
    return null;
  }
}

export async function pollAqi(): Promise<void> {
  const t0 = Date.now();
  const results = await Promise.all(STATIONS.map(fetchOne));
  const fresh = results.filter((r): r is AqiReading => r !== null);
  if (fresh.length === 0) {
    console.warn('aqi poll: all stations failed');
    return;
  }
  latest = fresh;
  lastUpdated = Math.floor(Date.now() / 1000);
  console.log(`aqi poll ok in ${Date.now() - t0}ms: ${fresh.length}/${STATIONS.length} stations`);
}

export interface AqiPayload {
  stations: AqiReading[];
  city_avg_aqi: number;
  city_avg_category: string;
  city_avg_color: string;
  last_updated: number;
  loading: boolean;
}

export function isAqiReady(): boolean {
  return latest.length > 0;
}

export function waitForFirstAqi(timeoutMs = 3500): Promise<void> {
  if (isAqiReady()) return Promise.resolve();
  const pending = firstPoll ?? runFirstPoll();
  return Promise.race([
    pending,
    new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
  ]);
}

export function getAqi(): AqiPayload {
  if (latest.length === 0) {
    return {
      stations: [],
      city_avg_aqi: 0,
      city_avg_category: 'loading',
      city_avg_color: '#6e7f94',
      last_updated: 0,
      loading: true,
    };
  }
  const avg = latest.reduce((s, r) => s + r.aqi, 0) / latest.length;
  const { category, color } = pm25ToAqi(latest.reduce((s, r) => s + r.pm25, 0) / latest.length);
  return {
    stations: latest,
    city_avg_aqi: Math.round(avg),
    city_avg_category: category,
    city_avg_color: color,
    last_updated: lastUpdated,
    loading: false,
  };
}

export function startAqiPolling(): void {
  runFirstPoll();
  setInterval(pollAqi, 15 * 60 * 1000);
}
