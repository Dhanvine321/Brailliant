import type { ReactNode } from "react";

export type HeadingLevel = 1 | 2 | 3 | 4;

export function Heading({
  level,
  className = "",
  children,
  id,
}: {
  level: HeadingLevel;
  className?: string;
  children: ReactNode;
  id?: string;
}) {
  const Tag = `h${level}` as const;
  return (
    <Tag id={id} className={className}>
      {children}
    </Tag>
  );
}
