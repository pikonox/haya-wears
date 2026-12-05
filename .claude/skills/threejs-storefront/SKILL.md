---
name: threejs-storefront
description: Rules for adding or changing 3D / WebGL (three.js) effects in this store, such as the hero silk cloth. Use when the user asks for 3D animation, WebGL, shaders, a 3D product viewer, or changes to SilkCanvas.
---

# 3D in this storefront

The store sells on phones over slow connections. 3D is decoration: it must never delay the headline, the first product images or a tap.

## Where the existing 3D lives

- `src/components/home/SilkCanvas.tsx`: plain three.js (no react-three-fiber), one displaced plane with a custom shader.
- `src/components/home/HeroSilk.tsx`: loads the canvas with `next/dynamic` (`ssr: false`) after `requestIdleCallback`, fades it in when the first frame is drawn.
- `src/components/home/Hero.tsx`: CSS gradient backdrop that shows before the canvas loads and where WebGL is missing. The admin can switch 3D off or replace it with a photo.

## Rules

1. Import named classes from `three` (`import { Mesh, ... } from "three"`), never `import * as THREE`. Keep three.js out of every route except the one that shows it.
2. Always dynamic-import the canvas component with `ssr: false` and mount it after idle. Skip it when `navigator.connection.saveData` is true.
3. Provide a CSS or image fallback that looks finished on its own.
4. Cap `devicePixelRatio` (1.5 on phones, 1.75 on desktop). Lower geometry segments on small screens.
5. Stop the render loop when the canvas is off screen (IntersectionObserver) and when the tab is hidden. With `prefers-reduced-motion`, draw one still frame and stop.
6. Read colours from the CSS variables (`--rose`, `--rose-deep`, `--ink`) so the admin theme applies to the scene.
7. Dispose geometry, material and renderer, and remove every listener, in the effect cleanup.
8. Keep the canvas `aria-hidden` and behind the content; text stays real HTML for SEO and accessibility.
9. After any change run `pnpm build`, then check the hero on a 390px-wide viewport and confirm no console errors.

## Scroll and pointer

Feed scroll progress and pointer position into shader uniforms and ease toward the target each frame (`value += (target - value) * 0.08`). Do not create a scroll listener per mesh. For DOM scroll animation use GSAP ScrollTrigger inside `useGSAP` with a `scope`, as in `ParcelSection.tsx`.

## Product viewers

A turntable built from 24 to 36 photos is lighter and more convincing for fabric than a real-time model. Only use a glTF model if the user supplies one; load it with Draco/Meshopt compression and keep it under 2 MB.
