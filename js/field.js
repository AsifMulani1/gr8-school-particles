// One field of light points that morphs between shapes, swirls in transit and parts around the pointer.
import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute vec3 posB;
  attribute vec3 colB;
  attribute float seed;
  uniform float uMorph, uTime, uSize, uAspect, uStir;
  uniform vec2 uPointer;
  varying vec3 vCol;
  varying float vFade;

  vec3 flow(vec3 p, float t) {
    return vec3(
      sin(p.y * 1.7 + t) + sin(p.z * 2.3 - t * 0.7),
      sin(p.z * 1.9 + t * 1.1) + sin(p.x * 1.3 + t * 0.6),
      sin(p.x * 1.6 - t * 0.9) + sin(p.y * 2.1 + t * 0.8)
    ) * 0.5;
  }

  void main() {
    float m = smoothstep(0.0, 1.0, clamp((uMorph - seed * 0.3) / 0.7, 0.0, 1.0));
    vec3 p = mix(position, posB, m);
    float transit = sin(m * 3.14159);
    p += flow(p * 0.8 + seed * 4.0, uTime * 0.35) * (0.025 + transit * 0.75);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 d = clip.xy / clip.w - uPointer;
    d.x *= uAspect;
    float push = exp(-dot(d, d) * 14.0) * uStir;
    mv.xy += normalize(d + 1e-4) * push * 0.55;
    mv.z += push * 0.4 * (seed - 0.5);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.55 + seed * 0.9) / -mv.z;
    vCol = mix(color, colB, m) * (1.0 + push * 1.5 + transit * 0.25);
    vFade = 0.55 + 0.45 * seed;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vCol;
  varying float vFade;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(vCol * a * vFade * 0.5, 1.0);
  }
`;

export class Field {
  constructor(host, count) {
    this.host = host;
    this.count = count;
    this.target = { morph: 0, tiltX: 0, tiltY: 0 };
    this.pointer = new THREE.Vector2(9, 9);
    this.stir = 0;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1633);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.camera.position.z = 9.5;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.domElement.className = 'gl';
    host.prepend(this.renderer.domElement);
    this.points = this.#makePoints();
    this.scene.add(this.points);
    this.#bindPointer();
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.clock = new THREE.Clock();
    this.#loop();
  }

  // Load shape a morphing towards shape b. morphNow keeps the picture continuous across the swap:
  // 0 when stepping forward (a is what was showing), 1 when stepping back (b was showing).
  setPair(a, b, morphNow) {
    this.uniforms.uMorph.value = morphNow;
    this.target.morph = morphNow;
    const g = this.points.geometry;
    g.attributes.position.array.set(a.pos);
    g.attributes.color.array.set(a.col);
    g.attributes.posB.array.set(b.pos);
    g.attributes.colB.array.set(b.col);
    ['position', 'color', 'posB', 'colB'].forEach(k => { g.attributes[k].needsUpdate = true; });
  }

  setMorph(m) { this.target.morph = m; }

  // Shift the shape sideways so text can sit beside it on wide screens.
  setOffset(x, y, scale = 1) {
    this.points.position.set(x, y, 0);
    this.points.scale.setScalar(scale);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    this.camera.aspect = w / h;
    this.camera.position.z = w / h < 0.8 ? 13 : 9.5;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.uniforms.uAspect.value = w / h;
    this.uniforms.uSize.value = 34 * this.renderer.getPixelRatio() * Math.min(1, h / 900 + 0.15);
  }

  #makePoints() {
    const g = new THREE.BufferGeometry(), n = this.count;
    const seeds = Float32Array.from({ length: n }, () => Math.random());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('posB', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('colB', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    this.uniforms = {
      uMorph: { value: 0 }, uTime: { value: 0 }, uSize: { value: 30 }, uAspect: { value: 1 },
      uStir: { value: 0 }, uPointer: { value: this.pointer },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, vertexColors: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    return pts;
  }

  #bindPointer() {
    const move = (x, y) => {
      const r = this.host.getBoundingClientRect();
      this.pointer.set(((x - r.left) / r.width) * 2 - 1, -(((y - r.top) / r.height) * 2 - 1));
      this.target.tiltY = this.pointer.x * 0.35;
      this.target.tiltX = -this.pointer.y * 0.2;
      this.stir = 1;
    };
    addEventListener('pointermove', e => move(e.clientX, e.clientY), { passive: true });
    addEventListener('pointerleave', () => { this.stir = 0; });
  }

  #loop() {
    requestAnimationFrame(() => this.#loop());
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime, u = this.uniforms;
    u.uTime.value = t;
    u.uMorph.value += (this.target.morph - u.uMorph.value) * Math.min(dt * 5, 1);
    this.stir *= 1 - Math.min(dt * 0.5, 1);
    u.uStir.value += (this.stir - u.uStir.value) * Math.min(dt * 6, 1);
    const p = this.points;
    p.rotation.y += (this.target.tiltY + Math.sin(t * 0.2) * 0.25 - p.rotation.y) * Math.min(dt * 1.5, 1);
    p.rotation.x += (this.target.tiltX - p.rotation.x) * Math.min(dt * 1.5, 1);
    this.renderer.render(this.scene, this.camera);
  }
}
