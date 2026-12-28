/** Suit colours. Twelve, because that is the most people a station holds. */
export interface Suit {
  readonly name: string;
  readonly main: string;
  readonly dark: string;
  readonly light: string;
}

export const SUITS: ReadonlyArray<Suit> = [
  { name: 'Red', main: '#e5484d', dark: '#8f2328', light: '#ff8a8d' },
  { name: 'Blue', main: '#3f7ff2', dark: '#1f429a', light: '#8fb5ff' },
  { name: 'Yellow', main: '#f2c230', dark: '#9a7408', light: '#ffe58a' },
  { name: 'Purple', main: '#9d5cf0', dark: '#572a9c', light: '#cda6ff' },
  { name: 'Orange', main: '#f07a24', dark: '#93430b', light: '#ffb37c' },
  { name: 'Cyan', main: '#2cc8dc', dark: '#0f6d7c', light: '#97f0fa' },
  { name: 'Pink', main: '#f072b4', dark: '#94346b', light: '#ffb4d9' },
  { name: 'Green', main: '#2fae5b', dark: '#13602f', light: '#83e2a3' },
  { name: 'White', main: '#dfe6ee', dark: '#7f8c9a', light: '#ffffff' },
  { name: 'Brown', main: '#96694a', dark: '#523522', light: '#cba284' },
  { name: 'Lime', main: '#a8d62c', dark: '#5b7a0c', light: '#dcf795' },
  { name: 'Slate', main: '#66788c', dark: '#333f4d', light: '#a5b5c6' },
];

export function suitFor(index: number | undefined): Suit {
  return SUITS[(index ?? 0) % SUITS.length];
}
