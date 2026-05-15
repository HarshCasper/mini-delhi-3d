// vite injects VITE_* at build time
export const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string;
if (!MAPBOX_TOKEN) {
  console.warn('VITE_MAPBOX_TOKEN missing — map will not load');
}
