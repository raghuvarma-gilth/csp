import { useState } from "react";
import { AlertTriangle, ExternalLink, Maximize2, Minimize2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/learning/primitives";
import { cn } from "@/lib/utils";

const APTIVERSE_URL = "https://www.aptiverse.in/";

const Aptitude = () => {
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  return (
    <div
      className={cn(
        "space-y-4",
        isFullscreen && "fixed inset-0 z-50 flex flex-col bg-background p-4 md:p-6",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          eyebrow="Aptitude"
          title="Aptitude Practice (AptiVerse)"
          description="Quantitative aptitude, logical reasoning, and verbal preparation embedded from aptiverse.in."
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((k) => k + 1)}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Reload
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="gap-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden />
                Exit Full View
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden />
                Full View
              </>
            )}
          </Button>

          <Button asChild size="sm" className="gap-1.5">
            <a href={APTIVERSE_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Open in New Tab
            </a>
          </Button>
        </div>
      </div>

      <Alert className="border-warning/35 bg-warning/10 text-foreground">
        <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
        <AlertTitle className="text-xs font-semibold">
          Iframe embedding notice for aptiverse.in
        </AlertTitle>
        <AlertDescription className="text-xs leading-relaxed text-muted-foreground">
          <code>aptiverse.in</code> currently sends <code>X-Frame-Options: DENY</code> and{" "}
          <code>Content-Security-Policy: frame-ancestors &apos;none&apos;</code>. If your browser
          refuses to display the embedded frame below, use <strong>Open in New Tab</strong> above
          (or allow framing in <code>aptiverse.in</code>&apos;s security headers if you manage that
          site).
        </AlertDescription>
      </Alert>

      <Card
        className={cn(
          "surface-card overflow-hidden border border-border/70",
          isFullscreen ? "flex-1 min-h-0" : "h-[calc(100vh-17rem)] min-h-[600px]",
        )}
      >
        <iframe
          key={reloadKey}
          src={APTIVERSE_URL}
          title="AptiVerse — Aptitude Learning Platform"
          className="h-full w-full border-0 bg-background"
          allow="clipboard-read; clipboard-write; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </Card>
    </div>
  );
};

export default Aptitude;
