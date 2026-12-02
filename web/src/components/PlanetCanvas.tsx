// The emerald planet: a WebGL sphere with a custom shader, parked past the
// top-right corner so only its lit limb and atmosphere show behind the UI.
//
// Cost control: one draw call per sphere, ~24 fps cap, paused while the tab is
// hidden, a single still frame when the user prefers reduced motion, and the
// pixel ratio capped at 1.5.

import { useEffect, useRef } from "react";
import * as THREE from "three";

// Shared 3D value noise + fbm (cheap, no texture lookups)
const NOISE = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }
`;

const planetVertex = /* glsl */ `
  varying vec3 vNormal;   // view space, for lighting and fresnel
  varying vec3 vObj;      // object space, for surface texture (rotates with the mesh)
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vObj = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const planetFragment = /* glsl */ `
  uniform vec3 uLight;     // view-space direction toward the light
  uniform vec3 uBg;        // page background, the night side fades into it
  uniform vec3 uSurfaceA;  // deep emerald
  uniform vec3 uSurfaceB;  // lighter moss
  uniform vec3 uRim;       // emerald
  uniform float uRadius;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vObj;
  ${NOISE}
  void main() {
    vec3 n = normalize(vNormal);
    vec3 p = vObj / uRadius;

    // Organic surface: continents of fbm, warped once for softer shapes
    float warp = fbm(p * 2.2);
    float land = fbm(p * 3.4 + warp * 1.6);
    float detail = fbm(p * 14.0);
    vec3 surface = mix(uSurfaceA, uSurfaceB, smoothstep(0.38, 0.72, land));
    surface *= 0.82 + 0.36 * detail;

    // Wide, soft terminator so the sphere reads as a big object with depth
    float ndl = dot(n, uLight);
    float day = smoothstep(-0.25, 0.85, ndl);
    vec3 color = mix(uBg, surface, day);

    // Atmospheric scattering: fresnel, strongest on the lit limb
    float facing = clamp(n.z, 0.0, 1.0);
    float fres = pow(1.0 - facing, 3.0);
    float limbLight = smoothstep(-0.35, 0.55, ndl);
    color += uRim * fres * limbLight * 0.32;

    // The thin luminous horizon line itself
    float horizon = pow(1.0 - facing, 14.0);
    float breathe = 0.88 + 0.12 * sin(uTime * 0.35);
    color += mix(uRim, vec3(0.85, 1.0, 0.92), 0.35) * horizon * limbLight * 0.95 * breathe;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const haloVertex = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Back faces of a slightly larger sphere: a glow that hugs the outside of the limb
const haloFragment = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uRim;
  uniform float uTime;
  varying vec3 vNormal;
  void main() {
    vec3 n = normalize(vNormal);
    // Visible back faces run from n.z≈-0.45 (touching the planet) to 0 (outer
    // edge of the shell): brightest against the planet, fading into space.
    float edge = pow(smoothstep(0.0, 0.45, -n.z), 2.2);
    float lit = smoothstep(-0.3, 0.7, dot(normalize(vec3(n.xy, 0.0)), normalize(vec3(uLight.xy, 0.0))));
    float breathe = 0.85 + 0.15 * sin(uTime * 0.35 + 1.0);
    float a = edge * lit * 0.28 * breathe;
    gl_FragColor = vec4(uRim * a, a);
  }
`;

const hex = (h: string) => new THREE.Color(h);

/** Where the sphere sits, in CSS pixels, for a given viewport. */
function layout(w: number, h: number) {
  if (w < 860) {
    const r = w * 0.95;
    return { r, cx: w * 1.28, cy: -w * 0.32 };
  }
  // Desktop: centre past the top-right corner; at 1440×900 the limb enters
  // the top edge around x≈640 and leaves the right edge around y≈480.
  const r = Math.max(w * 0.6, h * 0.95);
  return { r, cx: w + r * 0.1, cy: -r * 0.42 };
}

export default function PlanetCanvas({ onFail }: { onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      onFail();
      return;
    }
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);

    const light = new THREE.Vector3(-0.62, -0.5, 0.6).normalize();
    const time = { value: 0 };

    const planetMat = new THREE.ShaderMaterial({
      vertexShader: planetVertex,
      fragmentShader: planetFragment,
      uniforms: {
        uLight: { value: light },
        uBg: { value: hex("#020906") },
        uSurfaceA: { value: hex("#05190f") },
        uSurfaceB: { value: hex("#134a31") },
        uRim: { value: hex("#20e99a") },
        uRadius: { value: 1 },
        uTime: time,
      },
    });
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: haloVertex,
      fragmentShader: haloFragment,
      uniforms: { uLight: { value: light }, uRim: { value: hex("#20e99a") }, uTime: time },
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const geo = new THREE.SphereGeometry(1, 128, 96);
    const planet = new THREE.Mesh(geo, planetMat);
    const halo = new THREE.Mesh(geo, haloMat);
    planet.rotation.set(0.35, 0.6, 0.15);
    scene.add(halo, planet);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(w, h, false);
      // 1 world unit = 1 CSS pixel, origin top-left, y down
      camera.left = 0;
      camera.right = w;
      camera.top = 0;
      camera.bottom = -h;
      camera.updateProjectionMatrix();
      const { r, cx, cy } = layout(w, h);
      planet.scale.setScalar(r);
      planet.position.set(cx, -cy, 0);
      planetMat.uniforms.uRadius.value = r;
      halo.scale.setScalar(r * 1.12);
      halo.position.copy(planet.position);
      // Keep the halo behind the planet body
      halo.position.z = -r * 2;
    };
    resize();
    window.addEventListener("resize", resize);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || now - last < 1000 / 24) return;
      last = now;
      time.value = (now - start) / 1000;
      planet.rotation.y = 0.6 + time.value * 0.006; // a full turn takes ~17 min
      renderer.render(scene, camera);
    };
    if (still) renderer.render(scene, camera);
    else frame = requestAnimationFrame(draw);

    requestAnimationFrame(() => canvas.classList.add("ready"));

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      geo.dispose();
      planetMat.dispose();
      haloMat.dispose();
      renderer.dispose();
    };
  }, [onFail]);

  return <canvas ref={ref} className="planet-canvas" />;
}
