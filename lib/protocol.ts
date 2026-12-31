import type { Room } from './room';

export type Session = {
  code: string;
  revision: number;
  expires: number;
  actor: string;
  room: Room;
};
export type Invitation = {
  code: string;
  expires: number;
  name: string;
  readers: number;
  open: boolean;
};
export const ROOM_TTL = 24 * 60 * 60;
export const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function normalizedCode(input: string) {
  const code =
    input
      .trim()
      .split(/[?#]/)[0]
      .split('/')
      .filter(Boolean)
      .at(-1)
      ?.replace(/[\s-]/gu, '')
      .toUpperCase() ?? '';
  return code.length === 12 && [...code].every((c) => ALPHABET.includes(c)) ? code : '';
}
export function printedCode(code: string) {
  return code.match(/.{1,4}/g)?.join(' ') ?? code;
}
