import { coverUrl } from '@/lib/edition';
import type { CSSProperties } from 'react';
import type { Reader } from '@/lib/room';

const jackets: Record<string, string> = {
  'Blue Hour': 'blue-hour',
  'Red Moon': 'red-moon',
  'The Orchard': 'the-orchard',
  'Paper Birds': 'paper-birds',
};
const colors = [
  '#183b62',
  '#a23325',
  '#10472d',
  '#eda91e',
  '#683857',
  '#225654',
  '#91412a',
  '#333559',
  '#8d641d',
  '#6e282e',
  '#3b4a27',
  '#304a6e',
];
const foil = ['#f4cf86', '#fde09f', '#f8d38a', '#2a2517'];
export function Knot({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 64"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M43 14C18-6 4 16 4 32s14 38 39 18l20-17M57 50c25 20 39-2 39-18S82-6 57 14L37 31" />
      <path d="M13 31c11-2 17 2 27 9m47-8c-11 2-17-2-27-9" />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="wordmark">
      <svg
        viewBox="0 0 52 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M3.5 32Q1.4 21 3.8 13Q19 4.8 36.5 4.4C45.4 4 46.4 6 46.4 14.3M3.5 32C15.8 22.7 30 15.4 49 14.1L49.4 29Q32 20.5 12 26" />
      </svg>
      ShelfKnot
    </span>
  );
}
function Motif({ variant }: { variant: number }) {
  return (
    <svg
      viewBox="0 0 120 82"
      className="motif"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.05"
      aria-hidden="true"
    >
      {variant === 0 ? (
        <>
          <circle cx="65" cy="33" r="25" fill="currentColor" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={'M0 ' + (40 + i * 4) + 'q30 -16 60 0t60 0'}
              strokeWidth="1.8"
              style={{ mixBlendMode: 'difference' }}
            />
          ))}
        </>
      ) : variant === 1 ? (
        <>
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              d={
                'M-5 ' +
                (70 + i * 3) +
                'L38 ' +
                (20 + i * 4) +
                'L70 ' +
                (51 + i * 3) +
                'L90 ' +
                (24 + i * 5) +
                'L125 ' +
                (70 + i * 3)
              }
            />
          ))}
          <circle cx="67" cy="20" r="11" fill="currentColor" />
        </>
      ) : variant === 2 ? (
        <>
          {Array.from({ length: 18 }, (_, i) => (
            <ellipse
              key={i}
              cx="60"
              cy="22"
              rx="8"
              ry="19"
              transform={'rotate(' + i * 20 + ' 60 40)'}
            />
          ))}
        </>
      ) : (
        <>
          {Array.from({ length: 11 }, (_, i) => (
            <ellipse key={i} cx="60" cy={60 - i * 3.6} rx={54 - i * 4.1} ry="11" />
          ))}
          <path d="M60 6v65M40 25l20-19 20 19" strokeWidth="1.8" />
        </>
      )}
    </svg>
  );
}
export default function Book({ reader }: { reader: Reader }) {
  const jacket = Object.prototype.hasOwnProperty.call(jackets, reader.title)
    ? jackets[reader.title]
    : null;
  const style = {
    '--cover': colors[reader.cover % colors.length],
    '--ink': foil[reader.cover === 3 ? 3 : reader.cover % 3],
  } as CSSProperties;
  const length = [...reader.title].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1.7 : 1), 0);
  const font = Math.min(18.8, 95 / Math.sqrt(length * 1.85));
  return (
    <span className="book" style={style} role="img" aria-label={reader.title}>
      <span className="fore-edge" />
      <span className="front">
        {jacket ? (
          <img src={coverUrl(jacket)} alt="" draggable={false} width="720" height="960" />
        ) : (
          <span className="custom-cover">
            <span className="custom-title" style={{ fontSize: font + 'cqw' }}>
              {reader.title}
            </span>
            <Motif variant={reader.cover % 4} />
          </span>
        )}
      </span>
    </span>
  );
}
