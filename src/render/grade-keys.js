/**
 * Display-space grade, one key per shot boundary. Times are reference seconds.
 * [time, contrast, saturation, shadowR, shadowG, shadowB, highR, highG, highB, vignette]
 * Shadow and highlight tints are multipliers. The end card eases the vignette off.
 */
export const GRADE_KEYS = [
  [0, 1.22, 1.04, 0.88, 0.94, 1.08, 0.98, 1.0, 1.05, 0.1],
  [33, 1.0, 0.98, 0.98, 0.99, 1.02, 1.0, 1.0, 1.0, 0.04],
];
