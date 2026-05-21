// small status indicator at top-left during intro / when polling fails.
export function createStatusBar(): HTMLDivElement {
  const el = document.createElement('div');
  el.id = 'status-bar';
  el.style.cssText = `
    position: fixed;
    top: 14px;
    left: 14px;
    z-index: 100;
    padding: 8px 14px;
    border-radius: 999px;
    background: rgba(10, 14, 20, 0.7);
    backdrop-filter: blur(8px);
    color: #c5cdd9;
    font-size: 13px;
    font-weight: 500;
    pointer-events: none;
    transition: opacity 220ms;
    opacity: 0;
  `;
  el.textContent = 'mini-delhi-3d';
  document.body.appendChild(el);
  return el;
}

export function setStatus(el: HTMLDivElement, text: string, show: boolean): void {
  el.textContent = text;
  el.style.opacity = show ? '1' : '0';
}
