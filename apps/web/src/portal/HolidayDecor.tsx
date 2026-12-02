import type { CSSProperties } from 'react';
import './holiday.css';

const snowflakes = Array.from({ length: 28 }, (_, index) => {
  const duration = 8 + (index * 7 % 11);
  return {
    left: `${(index * 37 % 101)}%`,
    '--snow-size': `${2 + (index * 5 % 4)}px`,
    '--snow-opacity': 0.3 + (index * 17 % 13) * 0.035,
    '--snow-drift': `${(index * 13 % 73) - 36}px`,
    '--snow-duration': `${duration}s`,
    '--snow-delay': `-${duration * ((index * 17 % 29) / 29)}s`,
  } as CSSProperties;
});

export function Snowfall() {
  return (
    <div className="holiday-snow" aria-hidden="true">
      {snowflakes.map((style, index) => <span key={index} style={style} />)}
    </div>
  );
}

