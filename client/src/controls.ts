import type mapboxgl from 'mapbox-gl';
import { CFG } from './config';
import { togglePanel, closePanels } from './filter-bar';
import * as aqi from './aqi-layer';

interface ControlDef {
  title: string;
  icon: string;
  action: () => void;
  toggleClass?: string;
}

let rail: HTMLDivElement | null = null;

export function installControls(map: mapboxgl.Map): void {
  rail = document.createElement('div');
  rail.id = 'control-rail';
  document.body.appendChild(rail);

  const controls: Array<ControlDef | 'gap'> = [
    { title: 'Route search', icon: searchIcon(), action: () => togglePanel('search') },
    'gap',
    { title: 'Zoom in', icon: plusIcon(), action: () => map.zoomIn({ duration: 250 }) },
    { title: 'Zoom out', icon: minusIcon(), action: () => map.zoomOut({ duration: 250 }) },
    { title: 'Reset bearing to north', icon: compassIcon(), action: () => map.easeTo({ bearing: 0, pitch: CFG.defaultPitch, duration: 500 }) },
    'gap',
    { title: 'Toggle fullscreen', icon: fullscreenIcon(), action: toggleFullscreen },
    { title: 'Air quality + emissions', icon: airIcon(), action: () => aqi.toggleAir(), toggleClass: 'air-on' },
    { title: 'Cinematic visibility', icon: eyeIcon(), action: () => document.body.classList.toggle('visibility-boost'), toggleClass: 'visibility-boost' },
    { title: 'Eco mode', icon: batteryIcon(), action: () => document.body.classList.toggle('eco-mode'), toggleClass: 'eco-mode' },
    'gap',
    { title: 'Layer settings', icon: layersIcon(), action: () => togglePanel('layers') },
    { title: 'Tracking help', icon: cameraIcon(), action: () => togglePanel('camera') },
    { title: 'App info', icon: infoIcon(), action: () => togglePanel('info') },
  ];

  for (const def of controls) {
    if (def === 'gap') {
      const gap = document.createElement('div');
      gap.className = 'rail-gap';
      rail.appendChild(gap);
      continue;
    }
    const btn = document.createElement('button');
    btn.className = 'rail-button';
    btn.type = 'button';
    btn.title = def.title;
    btn.setAttribute('aria-label', def.title);
    btn.innerHTML = def.icon;
    btn.addEventListener('click', () => {
      def.action();
      if (def.toggleClass) btn.classList.toggle('active', document.body.classList.contains(def.toggleClass));
    });
    // honor initial state from persistence
    if (def.toggleClass && document.body.classList.contains(def.toggleClass)) {
      btn.classList.add('active');
    }
    rail.appendChild(btn);
  }

  document.addEventListener('keydown', evt => {
    if (evt.key === 'Escape') closePanels();
  });
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void document.documentElement.requestFullscreen();
  }
}

function svg(path: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
}

function searchIcon(): string {
  return svg('<circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M16 16l5 5"></path>');
}

function plusIcon(): string {
  return svg('<path d="M12 5v14M5 12h14"></path>');
}

function minusIcon(): string {
  return svg('<path d="M5 12h14"></path>');
}

function compassIcon(): string {
  return svg('<path d="M12 3l4 18-4-3-4 3 4-18z"></path>');
}

function fullscreenIcon(): string {
  return svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"></path>');
}

function eyeIcon(): string {
  return svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>');
}

function airIcon(): string {
  return svg('<path d="M3 8h11a3 3 0 1 0-3-3"></path><path d="M3 14h15a3 3 0 1 1-3 3"></path><path d="M3 11h17"></path>');
}

function batteryIcon(): string {
  return svg('<path d="M3 8h15v8H3zM21 10v4"></path><path d="M6 11v2M9 11v2"></path>');
}

function layersIcon(): string {
  return svg('<path d="M12 3l9 5-9 5-9-5 9-5z"></path><path d="M3 12l9 5 9-5M3 16l9 5 9-5"></path>');
}

function cameraIcon(): string {
  return svg('<path d="M4 7h4l2-2h4l2 2h4v12H4z"></path><circle cx="12" cy="13" r="3"></circle>');
}

function infoIcon(): string {
  return svg('<circle cx="12" cy="12" r="9"></circle><path d="M12 10v6M12 7h.01"></path>');
}
