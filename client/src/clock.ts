// top-left date/time stamp, mini-tokyo style.

let el: HTMLDivElement | null = null;

export function install(): void {
  el = document.createElement('div');
  el.id = 'clock';
  document.body.appendChild(el);
  tick();
  setInterval(tick, 1000);
}

function tick(): void {
  if (!el) return;
  const now = new Date();
  const dayName = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
  el.innerHTML = `
    <div class="clock-date">${dayName}</div>
    <div class="clock-time">${time}</div>
    <div class="clock-loc">Delhi · IST</div>
  `;
}
