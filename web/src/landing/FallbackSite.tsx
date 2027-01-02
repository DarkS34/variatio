import "./i18n";

import { RefreshCw } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lockup } from "@/components/ui/logo";
import { useT } from "@/lib/i18n";
import { Link, useRouter } from "@/lib/router";

import { DemoPage } from "./DemoPage";
import { LandingScreen } from "./LandingScreen";

/**
 * What a visitor sees while the installation does not answer: the landing under a strip that
 * says so, the demo, and for every other address, which needs the server, the notice alone.
 */
export function FallbackSite() {
  const { path } = useRouter();
  if (path === "/demo") return <DemoPage />;
  if (path !== "/") return <Offline />;
  return (
    <>
      <OfflineStrip />
      <LandingScreen />
    </>
  );
}

function OfflineStrip() {
  const { t } = useT();
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-border bg-sunk px-4 py-2 text-body"
    >
      <span>{t("landing.offline.strip")}</span>
      <Retry />
    </div>
  );
}

/** The notice an address of the application gets: a retry keeps the address, invitations included. */
function Offline() {
  const { t } = useT();
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <Lockup className="mb-6" />
        <Card className="p-5">
          <h1 className="text-title">{t("landing.offline.title")}</h1>
          <p className="mt-2 text-body text-muted-foreground">{t("landing.offline.body")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Retry />
            <Link to="/" className={buttonVariants({ variant: "ghost", size: "lg" })}>
              {t("landing.offline.home")}
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Ask for the page again: the installation answers it as soon as it is back. */
function Retry() {
  const { t } = useT();
  return (
    <Button size="lg" variant="outline" onClick={() => window.location.reload()}>
      <RefreshCw />
      {t("landing.offline.retry")}
    </Button>
  );
}
