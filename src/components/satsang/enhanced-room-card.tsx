"use client";

import * as React from "react";
import Link from "next/link";
import { Globe, Lock, Users, Sparkles, ArrowRight, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { SatsangRoomItem } from "@/lib/satsang/queries";

export interface EnhancedRoomCardProps {
  room: SatsangRoomItem;
  isMember?: boolean;
  onJoin?: (roomId: string, slug: string) => Promise<void>;
  isJoining?: boolean;
}

export function EnhancedRoomCard({
  room,
  isMember = false,
  onJoin,
  isJoining = false,
}: EnhancedRoomCardProps) {
  const isPrivate = room.visibility === "private";

  return (
    <Card
      surface="elevated"
      className="flex flex-col justify-between rounded-[20px] border border-sandalwood-border/80 bg-paper p-5 transition-all duration-200 hover:border-gold-border/70 hover:shadow-sacred-sm"
    >
      <CardHeader className="p-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant={isPrivate ? "gold" : "peacock"}
            className="gap-1 text-[11px] font-semibold tracking-wide capitalize shadow-2xs"
          >
            {isPrivate ? (
              <Lock className="size-3" aria-hidden={true} />
            ) : (
              <Globe className="size-3" aria-hidden={true} />
            )}
            <span>{room.visibility}</span>
          </Badge>

          <span className="flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
            <Users className="size-3.5 text-gold-antique" aria-hidden={true} />
            <span>
              {room.member_count} {room.member_count === 1 ? "devotee" : "devotees"}
            </span>
          </span>
        </div>

        <div>
          <CardTitle className="font-serif text-xl font-semibold text-ink line-clamp-1">
            {room.name}
          </CardTitle>
          <p className="mt-0.5 text-xs text-ink-muted">
            Host: <span className="font-medium text-ink">{room.host_name}</span> · {room.language.toUpperCase()}
          </p>
        </div>

        {room.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted text-pretty">
            {room.description}
          </p>
        )}
      </CardHeader>

      <CardContent className="p-0 mt-4 pt-3 border-t border-sandalwood-border/60">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral" className="text-[10px] bg-linen/90 border-sandalwood-border/70 text-ink-muted capitalize">
            {room.topic.replace(/_/g, " ")}
          </Badge>
          {room.default_daily_goal && (
            <Badge variant="neutral" className="text-[10px] bg-linen/90 border-sandalwood-border/70 text-ink-muted">
              {room.default_daily_goal} rounds aspiration
            </Badge>
          )}
        </div>
      </CardContent>

      <CardFooter className="p-0 mt-5 pt-3">
        {isMember ? (
          <Link
            href={`/rooms/${room.slug}`}
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "w-full justify-between rounded-xl group hover:border-gold-border font-semibold",
            })}
          >
            <span className="flex items-center gap-1.5 text-peacock-deep">
              <ShieldCheck className="size-4" aria-hidden={true} />
              <span>Enter Community</span>
            </span>
            <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        ) : isPrivate ? (
          <Link
            href="/rooms/invite"
            className={buttonStyles({
              variant: "outline",
              size: "sm",
              className: "w-full justify-center rounded-xl text-ink-muted font-medium hover:text-ink",
            })}
          >
            <Lock className="size-3.5 mr-1.5 text-gold-antique" aria-hidden={true} />
            <span>Redeem Invitation</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled={isJoining}
            onClick={() => onJoin?.(room.id, room.slug)}
            className={buttonStyles({
              variant: "primary",
              size: "sm",
              className: "w-full justify-center rounded-xl font-semibold shadow-xs active:scale-[0.98]",
            })}
          >
            <Sparkles className="size-3.5 mr-1.5 text-gold-antique" aria-hidden={true} />
            <span>{isJoining ? "Joining..." : "Join Community"}</span>
          </button>
        )}
      </CardFooter>
    </Card>
  );
}
