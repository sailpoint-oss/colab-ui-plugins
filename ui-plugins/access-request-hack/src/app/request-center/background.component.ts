import {
  Component, ChangeDetectionStrategy, inject, ElementRef, afterNextRender, viewChild, NgZone,
} from '@angular/core';

type RGB = [number, number, number];

/** Our palette, remapped from the solarpunk landscape regions. */
const SKY_LIGHT: RGB = [238, 247, 253];
const SKY_DEEP: RGB = [111, 168, 201];
const GREENS: RGB[] = [[154, 166, 106], [111, 125, 67], [139, 173, 87], [71, 98, 60]];
const WARM: RGB[] = [[230, 171, 63], [217, 122, 78], [233, 182, 191]];
const CREAM: RGB = [246, 239, 224];
const ESPRESSO: RGB = [58, 44, 34];
const TEAL: RGB = [47, 212, 196];

const SW = 180; // landscape sample resolution

const lerp = (a: RGB, b: RGB, k: number): RGB =>
  [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/**
 * Background: the solarpunk landscape (`public/solarpunk-bg.jpg`) rendered as an
 * abstract pointillist field. Circles are placed on a heavily-jittered grid;
 * each samples the landscape at its position and is remapped into our palette —
 * sky-blue dominant, greens where the vegetation is, cream on the city/airships,
 * sparse warm glints near the horizon. Drawn to a canvas (cheap, static).
 */
@Component({
  selector: 'arc-bg',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
  styles: `
    :host {
      position: absolute; inset: 0; z-index: 0; overflow: hidden;
      background: linear-gradient(180deg, #eef7fd 0%, #9cc3e3 55%, #5f97c9 100%);
    }
    canvas { position: absolute; inset: -44px; width: calc(100% + 88px); height: calc(100% + 88px);
      display: block; filter: blur(5px) saturate(.86); }
  `,
})
export class BackgroundComponent {
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private seed = 0x2f6e2b1;
  private landscape?: ImageData;

  constructor() {
    afterNextRender(() => {
      const img = new Image();
      img.onload = () => {
        const off = document.createElement('canvas');
        off.width = SW;
        off.height = SW;
        const octx = off.getContext('2d', { willReadFrequently: true });
        if (!octx) return;
        octx.drawImage(img, 0, 0, SW, SW);
        this.landscape = octx.getImageData(0, 0, SW, SW);
        this.draw();
      };
      img.src = 'solarpunk-bg.jpg';

      this.zone.runOutsideAngular(() => {
        let raf = 0;
        const ro = new ResizeObserver(() => {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(() => this.draw());
        });
        ro.observe(this.hostEl);
      });
    });
  }

  /** Deterministic RNG so the field is stable across renders/screenshots. */
  private rnd(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  private pick(arr: RGB[]): RGB { return arr[Math.floor(this.rnd() * arr.length)]; }

  private sampleLandscape(nx: number, ny: number): RGB {
    const d = this.landscape!;
    const x = Math.max(0, Math.min(SW - 1, Math.floor(nx * SW)));
    const y = Math.max(0, Math.min(SW - 1, Math.floor(ny * SW)));
    const i = (y * SW + x) * 4;
    return [d.data[i], d.data[i + 1], d.data[i + 2]];
  }

  /** Remap a sampled landscape pixel into our palette by loose region class. */
  private mapColor(nx: number, ny: number): RGB {
    const [r, g, b] = this.sampleLandscape(nx, ny);
    const bright = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const green = g - Math.max(r, b) > 6;
    const warm = r > g + 4 && g > b && r > 140;

    let out: RGB = lerp(SKY_LIGHT, SKY_DEEP, Math.max(0, Math.min(1, ny))); // sky base
    if (green) out = this.rnd() < 0.08 ? ESPRESSO : this.pick(GREENS);      // vegetation / trunks
    else if (bright > 212 && sat < 46) out = CREAM;                         // city / airships / cloud
    else if (warm && this.rnd() < 0.5) out = this.pick(WARM);               // sparse horizon glints
    if (this.rnd() < 0.01) out = TEAL;                                      // rare punk pop

    const j = () => this.rnd() * 16 - 8;                                    // hue jitter
    return [out[0] + j(), out[1] + j(), out[2] + j()];
  }

  private draw(): void {
    if (!this.landscape) return;
    const canvas = this.cv().nativeElement;
    const w = Math.ceil(this.hostEl.clientWidth + 88);
    const h = Math.ceil(this.hostEl.clientHeight + 88);
    if (w <= 88 || h <= 88) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.seed = 0x2f6e2b1;

    const step = 22; // jittered grid → random-looking but full coverage
    for (let gx = step / 2; gx < w + step; gx += step) {
      for (let gy = -step; gy < h + step; gy += step) {
        const rad = 10 + this.rnd() * 15;               // dia 20–50
        const cx = gx + (this.rnd() * 26 - 13);
        const cy = gy + (this.rnd() * 26 - 13);
        const [rr, gg, bb] = this.mapColor(cx / w, cy / h);
        ctx.fillStyle = `rgba(${rr | 0},${gg | 0},${bb | 0},0.82)`;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
