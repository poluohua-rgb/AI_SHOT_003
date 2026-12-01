import * as THREE from 'three';

/** The WebGL renderer. Behaviour here is part of the frozen render baseline once that lands. */
export function createRenderer(canvas, { capture = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: capture });
  renderer.setPixelRatio(capture ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(720, 900, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}
