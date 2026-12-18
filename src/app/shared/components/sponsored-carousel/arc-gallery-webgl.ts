export interface ArcGalleryProduct {
  id: string | number;
  name: string;
  brand?: string | null;
  imageUrl?: string | null;
}
export interface ArcCardFrame {
  index: number;
  delta: number;
  absDelta: number;
  isVisible: boolean;
  isCenter: boolean;
  x: number;
  cardCenterY: number;
  mediaCenterY: number;
  scale: number;
  tiltYRad: number;
  tiltYDeg: number;
  alpha: number;
  zIndex: number;
  focus: number;
}

export function computeArcCardFrames(
  count: number,
  phase: number,
  stageW: number,
  stageH: number,
  cardW: number,
  cardH: number,
  mediaH: number,
): ArcCardFrame[] {
  if (count === 0) return [];
  const half = count / 2;
  const spacing = cardW * 1.04;
  const frames: ArcCardFrame[] = [];

  for (let i = 0; i < count; i++) {
    let delta = i - phase;
    if (count > 1) {
      while (delta > half) delta -= count;
      while (delta < -half) delta += count;
    }

    const absDelta = Math.abs(delta);
    const isVisible = absDelta <= 2.35 || count <= 3;
    const focus = Math.max(0, 1 - absDelta * 0.55);
    const scale = 0.78 + focus * 0.28; // center: 1.06, side: ~0.90
    const x = stageW * 0.5 + delta * spacing;
    const arcDrop = Math.pow(absDelta, 1.45) * 18;
    const cardCenterY = stageH * 0.5 + arcDrop - 8;
    const mediaCenterY = cardCenterY - ((cardH - mediaH) * 0.5) * scale;
    const tiltYRad = Math.max(-0.3, Math.min(0.3, -delta * 0.14));
    const tiltYDeg = (tiltYRad * 180) / Math.PI;
    const alpha = isVisible ? Math.max(0.2, 1 - absDelta * 0.26) : 0;
    const zIndex = Math.max(1, Math.round(30 - absDelta * 10));

    frames.push({
      index: i,
      delta,
      absDelta,
      isVisible,
      isCenter: absDelta < 0.45,
      x,
      cardCenterY,
      mediaCenterY,
      scale,
      tiltYRad,
      tiltYDeg,
      alpha,
      zIndex,
      focus,
    });
  }

  return frames;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 aPosition;
in vec2 aUv;

uniform vec2 uResolution;
uniform vec2 uCardSize;
uniform vec2 uOffset;
uniform float uScale;
uniform float uTiltY;

out vec2 vUv;

void main() {
  vec2 scaled = aPosition * uCardSize * uScale;
  float perspective = 1.0 / (1.0 + (scaled.x * sin(uTiltY)) / 950.0);
  vec2 projected = vec2(scaled.x * cos(uTiltY) * perspective, scaled.y * perspective);
  vec2 screenPos = uOffset + projected;

  vec2 clip = (screenPos / uResolution) * 2.0 - 1.0;
  clip.y = -clip.y;

  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = aUv;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uTexture;
uniform float uAlpha;
uniform float uParallax;
uniform float uFocus;

out vec4 outColor;

void main() {
  vec2 uv = vUv;
  uv.x = clamp((uv.x - 0.5) * 0.9 + 0.5 + uParallax, 0.0, 1.0);
  uv.y = clamp((uv.y - 0.5) * 0.94 + 0.5, 0.0, 1.0);

  vec4 texColor = texture(uTexture, uv);
  vec3 shaded = texColor.rgb * mix(0.84, 1.0, uFocus);
  outColor = vec4(shaded, texColor.a * uAlpha);
}
`;

export class ArcGalleryWebGL {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
private textures = new Map<string | number, WebGLTexture>();

  private uResolution: WebGLUniformLocation | null = null;
  private uCardSize: WebGLUniformLocation | null = null;
  private uOffset: WebGLUniformLocation | null = null;
  private uScale: WebGLUniformLocation | null = null;
  private uTiltY: WebGLUniformLocation | null = null;
  private uTexture: WebGLUniformLocation | null = null;
  private uAlpha: WebGLUniformLocation | null = null;
  private uParallax: WebGLUniformLocation | null = null;
  private uFocus: WebGLUniformLocation | null = null;

  init(canvas: HTMLCanvasElement): boolean {
    try {
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      if (!gl) return false;

      const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) return false;

      const program = gl.createProgram();
      if (!program) return false;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return false;
      }

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      if (!vao || !vbo) return false;

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const quad = new Float32Array([
        -0.5, -0.5, 0, 0,
         0.5, -0.5, 1, 0,
        -0.5,  0.5, 0, 1,
        -0.5,  0.5, 0, 1,
         0.5, -0.5, 1, 0,
         0.5,  0.5, 1, 1,
      ]);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(program, 'aPosition');
      const uvLoc = gl.getAttribLocation(program, 'aUv');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(uvLoc);
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
      gl.bindVertexArray(null);

      this.gl = gl;
      this.program = program;
      this.vao = vao;
      this.vbo = vbo;

      this.uResolution = gl.getUniformLocation(program, 'uResolution');
      this.uCardSize = gl.getUniformLocation(program, 'uCardSize');
      this.uOffset = gl.getUniformLocation(program, 'uOffset');
      this.uScale = gl.getUniformLocation(program, 'uScale');
      this.uTiltY = gl.getUniformLocation(program, 'uTiltY');
      this.uTexture = gl.getUniformLocation(program, 'uTexture');
      this.uAlpha = gl.getUniformLocation(program, 'uAlpha');
      this.uParallax = gl.getUniformLocation(program, 'uParallax');
      this.uFocus = gl.getUniformLocation(program, 'uFocus');

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      return true;
    } catch {
      return false;
    }
  }

  syncProducts(products: ArcGalleryProduct[]): void {
    const gl = this.gl;
    if (!gl) return;

    const validIds = new Set(products.map((p) => p.id));
    for (const [id, tex] of this.textures.entries()) {
      if (!validIds.has(id)) {
        gl.deleteTexture(tex);
        this.textures.delete(id);
      }
    }

    for (const product of products) {
      if (!this.textures.has(product.id)) {
        const tex = this.createPlaceholderTexture(gl, product);
        this.textures.set(product.id, tex);
        this.loadProductImage(gl, product, tex);
      }
    }
  }

 render(
  width: number,
  height: number,
  dpr: number,
  products: ArcGalleryProduct[],
  frames: ArcCardFrame[],
  cardW: number,
  mediaH: number,
): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.vao || products.length === 0 || width <= 0 || height <= 0) {
      return;
    }

    const canvas = gl.canvas as HTMLCanvasElement;
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    gl.viewport(0, 0, targetW, targetH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uResolution, width, height);
    gl.uniform2f(this.uCardSize, cardW, mediaH);

    const drawOrder = [...frames]
      .filter((f) => f.isVisible)
      .sort((a, b) => b.absDelta - a.absDelta);

    for (const frame of drawOrder) {
      const product = products[frame.index];
      const tex = product ? this.textures.get(product.id) : undefined;
      if (!tex) continue;

      const parallax = Math.max(-0.06, Math.min(0.06, -frame.delta * 0.03));

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(this.uTexture, 0);
      gl.uniform2f(this.uOffset, frame.x, frame.mediaCenterY);
      gl.uniform1f(this.uScale, frame.scale);
      gl.uniform1f(this.uTiltY, frame.tiltYRad);
      gl.uniform1f(this.uAlpha, frame.alpha);
      gl.uniform1f(this.uParallax, parallax);
      gl.uniform1f(this.uFocus, frame.focus);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.bindVertexArray(null);
  }

  destroy(): void {
    const gl = this.gl;
    if (!gl) return;
    for (const tex of this.textures.values()) {
      gl.deleteTexture(tex);
    }
    this.textures.clear();
    if (this.vbo) gl.deleteBuffer(this.vbo);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.program) gl.deleteProgram(this.program);
    this.vbo = null;
    this.vao = null;
    this.program = null;
    this.gl = null;
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private createPlaceholderTexture(gl: WebGL2RenderingContext, product:ArcGalleryProduct): WebGLTexture {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (c) {
      c.width = 512;
      c.height = 320;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#246453';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = '#f56523';
        ctx.fillRect(0, 0, c.width, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText((product.brand ?? '').toUpperCase(), 28, 72);        ctx.fillStyle = '#f4ede4';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(product.name.slice(0, 28), 28, 120);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        return tex;
      }
    }

    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([36, 36, 36, 255]),
    );
    return tex;
  }

  private loadProductImage(gl: WebGL2RenderingContext, product: ArcGalleryProduct, tex: WebGLTexture): void {
    if (typeof Image === 'undefined' || !product.imageUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!this.gl) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      } catch {
        // Keep BIDLIFY placeholder texture on CORS failure
      }
    };
    img.src = product.imageUrl;
  }
}
