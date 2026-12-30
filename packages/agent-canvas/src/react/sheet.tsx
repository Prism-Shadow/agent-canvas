/**
 * The sheet a block lies on. Inside a sheet the same component draws none: the block becomes a
 * section, with its title and its space but no box, so boxes never stand in boxes.
 */
import { useContext, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { InSheet } from "./host.js";

export interface SheetProps {
  /** The block, for styles and tests. */
  kind: string;
  title?: string | undefined;
  subtitle?: string | undefined;
  /** At the head's far end. */
  aside?: ReactNode;
  foot?: ReactNode;
  children?: ReactNode;
}

export function Sheet({ kind, title, subtitle, aside, foot, children }: SheetProps): ReactElement {
  const inside = useContext(InSheet);
  const id = useId();
  const headed = title !== undefined || subtitle !== undefined || aside !== undefined;
  return (
    <section
      className={inside ? "ac-section" : "ac-sheet"}
      data-block={kind}
      aria-labelledby={title !== undefined ? id : undefined}
    >
      {headed && (
        <header className="ac-head">
          <div>
            {title !== undefined && (
              <div className="ac-title" id={id}>
                {title}
              </div>
            )}
            {subtitle !== undefined && <div className="ac-quiet">{subtitle}</div>}
          </div>
          {aside}
        </header>
      )}
      <InSheet.Provider value={true}>{children}</InSheet.Provider>
      {foot !== undefined && <footer className="ac-foot">{foot}</footer>}
    </section>
  );
}
