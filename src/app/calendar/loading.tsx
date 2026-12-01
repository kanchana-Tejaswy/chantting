import { AppShell } from "@/components/layout/app-shell";
import { LotusEmblem } from "@/components/sacred/ornaments";

export default function CalendarLoading() {
  return (
    <AppShell pageTitle="Calendar">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
        {/* Panchang Hero Skeleton */}
        <div className="h-48 rounded-[20px] border border-gold-antique/20 bg-linen/60 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-ink-muted">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-krishna-midnight text-gold-antique overflow-hidden border border-gold-antique/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/branding/smaran-main-logo.jpg"
                alt="SMARAN Logo"
                className="size-full object-cover rounded-full"
              />
            </span>
            <span className="font-display text-sm tracking-wide">
              Loading Sacred Panchang...
            </span>
          </div>
        </div>

        {/* Toolbar Skeleton */}
        <div className="h-14 rounded-[14px] bg-linen/40 border border-sandalwood-border/40" />

        {/* Month Grid Skeleton */}
        <div className="h-[460px] rounded-[20px] bg-linen/30 border border-sandalwood-border/40" />
      </div>
    </AppShell>
  );
}
