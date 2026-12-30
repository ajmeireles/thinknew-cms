// Deliberately limited to same-site paths for the synthetic PoC. No protocol or encoded separators.
export const safeNavigationPath = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 200 && /^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]*$/.test(value) && !/[\r\n]/.test(value)
