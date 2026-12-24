export interface DiscoveryState {
  planet: boolean;
  compare: boolean;
  collapse: boolean;
}

export const EMPTY_DISCOVERY: DiscoveryState = { planet: false, compare: false, collapse: false };

export function discover(state: DiscoveryState, event: 'planet' | 'compare' | 'collapse'): DiscoveryState {
  return { ...state, [event]: true };
}