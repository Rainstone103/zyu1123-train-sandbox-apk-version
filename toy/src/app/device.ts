/** How fast this phone or computer is expected to be, scored from what the browser will say about it. */

export type PerformanceTier = 'high' | 'medium' | 'low';

export interface DevicePerformance {
  /** Zero to one hundred; the higher the better. */
  score: number;
  tier: PerformanceTier;
  renderer: string;
  cores: number;
  memory: number;
  maxTexture: number;
}

export const tierOf = (score: number): PerformanceTier => (score >= 65 ? 'high' : score >= 45 ? 'medium' : 'low');

interface NavWithMemory extends Navigator {
  deviceMemory?: number;
}

function scoreOf(renderer: string, cores: number, memory: number, maxTexture: number): number {
  const name = renderer.toLowerCase();
  const software = /swiftshader|llvmpipe|basic render|softpipe/.test(name);
  const high = /\bapple m\d|\brtx\b|radeon rx [6-9]\d{3}|adreno.*\b[7-9]\d\d\b|mali-g[7-9]\d/i.test(name);
  const weak = /adreno.*\b(3\d\d|4\d\d|5\d\d|6[0-3]\d)\b|mali-(4|5|t|g3\d|g5[0-7])\b|powervr|videocore/i.test(name);
  const computerGpu = /intel.*\b(u?hd|gma)\b|iris(?!.*xe)|radeon.*\b(graphics|vega)\b|radeon r\d/i.test(name);
  let base = name ? 55 : 35;
  if (software) base = 5;
  else if (high) base = 90;
  else if (weak) base = 25;
  else if (computerGpu) base = 45;
  let score = base;
  score += Math.max(-8, Math.min(15, (cores - 4) * 3));
  score += Math.max(-8, Math.min(12, (memory - 4) * 4));
  if (maxTexture && maxTexture < 4096) score -= 12;
  else if (maxTexture && maxTexture >= 8192) score += 4;
  if (!name) score -= 10;
  if (typeof window !== 'undefined' && window.devicePixelRatio > 2.5) score -= 4;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function hardware(): { cores: number; memory: number } {
  if (typeof navigator === 'undefined') return { cores: 0, memory: 0 };
  const nav = navigator as NavWithMemory;
  return { cores: nav.hardwareConcurrency || 0, memory: nav.deviceMemory || 0 };
}

/** The score for a context the scene has already made. */
export function scoreDevice(gl: WebGLRenderingContext | WebGL2RenderingContext, renderer: string): number {
  const { cores, memory } = hardware();
  const maxTexture = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
  return scoreOf(renderer, cores, memory, maxTexture);
}

let measured: DevicePerformance | null = null;

/** The device's score, measured once with a small throw-away WebGL context when there is no scene yet. */
export function measureDevice(): DevicePerformance {
  if (measured) return measured;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let renderer = '';
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    }
  } catch {
    // no graphics: the empty score is the safe answer
  }
  const { cores, memory } = hardware();
  const maxTexture = gl ? Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0 : 0;
  const score = scoreOf(renderer, cores, memory, maxTexture);
  measured = { score, tier: tierOf(score), renderer, cores, memory, maxTexture };
  try {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    // it was only a probe
  }
  return measured;
}

/** The score in a band that can be read at once. */
export const performanceLabel = (score: number): string => (score >= 65 ? '良好' : score >= 45 ? '中等' : '低端');
