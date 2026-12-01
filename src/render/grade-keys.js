/**
 * Display-space grade, one key per shot boundary. Times are reference seconds.
 * [time, contrast, saturation, shadowR, shadowG, shadowB, highR, highG, highB, vignette]
 * Shadow and highlight tints are multipliers. The end card eases the vignette off.
 */
export const GRADE_KEYS = [
  [0, 1.18, 1.0, 0.96, 0.97, 0.99, 1.0, 1.01, 1.03, 0.08],
  [33, 1.0, 0.98, 0.98, 0.99, 1.02, 1.0, 1.0, 1.0, 0.04],
];
