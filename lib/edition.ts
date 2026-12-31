// The portable HTML build substitutes this module at bundle time.
export const portable = false;
export function coverUrl(jacket: string) {
  return '/covers/' + jacket + '.webp';
}
