import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { Lockup } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

/**
 * The shell the three unauthenticated screens share.
 *
 * They are the only part of the app rendered before a session exists, so they cannot use
 * `AppShell`: there is no pipeline to read, no stream to connect and no navigation that
 * would lead anywhere.
 */
export function AuthLayout({
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** The registration's width: its form says more than a login, and at 384 px it wrapped every line. */
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-8 sm:py-16">
      <div className={cn("w-full", wide ? "max-w-md" : "max-w-sm")}>
        <Lockup className="mb-6" />

        <Card className="p-5 sm:p-8">
          <h1 className="font-display font-expanded text-title">{title}</h1>
          {description ? (
            <p className="mt-1 text-body text-muted-foreground">{description}</p>
          ) : null}
          <div className="mt-6">{children}</div>
        </Card>

        {footer ? <div className="mt-4 text-center text-body">{footer}</div> : null}
      </div>
    </div>
  );
}
