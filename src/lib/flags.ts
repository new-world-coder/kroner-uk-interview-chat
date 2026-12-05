/** Hidden query-string switches used by the tour: ?fail=1, ?debug=1, ?slowSearch=1. */
export function readFlag(name: string): boolean {
  if (typeof window === 'undefined') return false;
  const value = new URLSearchParams(window.location.search).get(name);
  return value !== null && value !== '0' && value !== 'false';
}
