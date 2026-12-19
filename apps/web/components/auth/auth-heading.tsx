import type { ReactNode } from "react";

/** Title and subtitle of an auth screen, as the boards set them. */
export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div>
      <h1 className="text-heading-auth font-medium tracking-tight">{title}</h1>
      {description ? <p className="mt-1.5 text-muted-foreground">{description}</p> : null}
    </div>
  );
}
