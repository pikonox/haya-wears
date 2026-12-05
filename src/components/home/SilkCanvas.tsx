"use client";

import { useEffect, useRef } from "react";
import {
  Color,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

/**
 * A sheet of satin, displaced and lit in a shader. It drifts on its own, leans
 * toward the pointer and lifts away as the page scrolls.
 */

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uPointer;
  varying vec3 vView;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vHeight;

  float cloth(vec2 p, float t) {
    float h = 0.0;
    // Long diagonal drapes, then tighter folds riding on top of them.
    float drift = sin(p.y * 0.7 + t * 0.2) * 1.3;
    h += sin(p.x * 1.1 + p.y * 0.35 + t * 0.4 + drift) * 0.4;
    h += sin(p.x * 2.4 + p.y * 1.1 + t * 0.34 + drift * 1.6) * 0.17;
    h += sin(p.x * 4.3 - p.y * 0.9 + t * 0.52 + drift * 2.1) * 0.075;
    h += sin(p.x * 7.4 + p.y * 2.2 + t * 0.7 + drift * 2.6) * 0.03;
    vec2 d = p - uPointer;
    h += exp(-dot(d, d) * 0.55) * 0.28;
    return h;
  }

  void main() {
    vUv = uv;
    vec3 p = position;
    float t = uTime;
    float h = cloth(p.xy, t);
    float e = 0.02;
    float hx = cloth(p.xy + vec2(e, 0.0), t) - h;
    float hy = cloth(p.xy + vec2(0.0, e), t) - h;
    vec3 n = normalize(vec3(-hx / e, -hy / e, 1.0));
    p.z += h + uScroll * (0.6 + uv.y * 1.4);
    vHeight = h;
    vNormal = normalize(normalMatrix * n);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  uniform vec3 uRose;
  uniform vec3 uDeep;
  uniform vec3 uInk;
  uniform vec3 uLight;
  uniform float uScroll;
  varying vec3 vView;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vHeight;

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(-vView);
    vec3 L = normalize(uLight);
    vec3 H = normalize(L + V);

    float diffuse = max(dot(N, L), 0.0);
    float ndh = max(dot(N, H), 0.0);
    float sheen = pow(ndh, 9.0);
    float glint = pow(ndh, 70.0);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    vec3 base = mix(uDeep, uRose, smoothstep(-0.55, 0.6, vHeight));
    vec3 col = base * (0.16 + diffuse * 0.9);
    col += uRose * sheen * 0.55;
    col += vec3(1.0, 0.86, 0.9) * glint * 0.7;
    col += mix(uRose, vec3(1.0), 0.35) * rim * 0.22;
    // Valleys fall into the page colour so the cloth melts into the background.
    col = mix(uInk, col, smoothstep(-0.95, 0.15, vHeight) * 0.85 + 0.15);

    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x)
               * smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    gl_FragColor = vec4(col, edge * (1.0 - uScroll * 0.55));
  }
`;

function cssColor(name: string, fallback: string): Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  try {
    return new Color(value || fallback);
  } catch {
    return new Color(fallback);
  }
}

export default function SilkCanvas({ onReady }: { onReady?: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return; // No WebGL: the CSS backdrop stays.
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 767px)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const scene = new Scene();
    const camera = new PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0, 7.2);

    const segments = small ? 110 : 190;
    const geometry = new PlaneGeometry(11, 8.4, segments, Math.round(segments * 0.76));
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uPointer: { value: new Vector2(1.5, 0.2) },
        uRose: { value: cssColor("--rose", "#c8245c") },
        uDeep: { value: cssColor("--rose-deep", "#8e1340") },
        uInk: { value: cssColor("--ink", "#2a0f1f") },
        uLight: { value: new Vector3(-0.5, 0.75, 0.85) },
      },
    });
    const mesh = new Mesh(geometry, material);
    scene.add(mesh);

    const layout = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const portrait = w / h < 0.9;
      // Desktop: drape across the right two-thirds. Phone: fill the upper half.
      mesh.rotation.set(portrait ? -0.62 : -0.5, portrait ? 0.12 : -0.34, portrait ? 0.5 : 0.3);
      mesh.position.set(portrait ? 0.3 : 2.3, portrait ? 1.45 : 0.05, portrait ? -2.6 : -0.6);
    };
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(host);

    const pointer = new Vector2(1.5, 0.2);
    const onPointer = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width - 0.5) * 9, -((e.clientY - r.top) / r.height - 0.5) * 6);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let scrollTarget = 0;
    const onScroll = () => {
      const r = host.getBoundingClientRect();
      scrollTarget = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !reduceMotion) start();
    });
    io.observe(host);

    let raf = 0;
    let running = false;
    let last = performance.now();
    let time = 4;
    let announced = false;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const u = material.uniforms;
      u.uTime.value = time;
      (u.uPointer.value as Vector2).lerp(pointer, 0.04);
      u.uScroll.value += (scrollTarget - u.uScroll.value) * 0.08;
      renderer.render(scene, camera);
      if (!announced) {
        announced = true;
        readyRef.current?.();
      }
      if (visible && !document.hidden && !reduceMotion) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      if (!document.hidden && visible && !reduceMotion) start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Reduced motion: draw one still frame and stop.
    running = true;
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />;
}
