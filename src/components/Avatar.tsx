import React from 'react';

type AvatarProps = {
  name: string;
  index: number;
};

export function Avatar({ name, index }: AvatarProps) {
  const letter = (name.trim().charAt(0) || '?').toUpperCase();
  const colorVar = `var(--av-${(index % 5) + 1})`;

  return (
    <span
      className="avatar"
      style={{ backgroundColor: colorVar }}
      title={name}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}
