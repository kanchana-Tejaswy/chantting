"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  MessageSquare,
  Calendar,
  Flame,
  Plus,
  BookOpen,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";

export interface SatsangWelcomeHeroProps {
  user: { displayName: string } | null;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onCreateRoomClick: () => void;
  onAskQuestionClick: () => void;
  onScheduleEventClick: () => void;
}

export function SatsangWelcomeHero({
  user,
  activeTab,
  onTabChange,
  onCreateRoomClick,
  onAskQuestionClick,
  onScheduleEventClick,
}: SatsangWelcomeHeroProps) {
  return (
    <header className="group relative overflow-hidden rounded-[24px] border border-sandalwood-border/80 bg-paper shadow-sacred-md transition-shadow duration-200">
      {/* Sacred Vrindavan Satsang Panoramic Ambient Artwork */}
      <div className="relative h-40 w-full overflow-hidden border-b border-sandalwood-border/60 sm:h-48 md:h-56">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/media/nav-satsang.jpg"
          alt="Sri Caitanya Mahaprabhu and devotees in Harinama Sankirtana"
          className="h-full w-full object-cover object-[center_35%] filter brightness-[0.94] contrast-[1.05] transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.015]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-paper via-paper/50 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/15 via-transparent to-ink/5"
        />

        {/* Sanskrit & English Sacred Badge */}
        <div className="absolute bottom-3.5 left-4 z-10 flex items-center gap-2 rounded-full border border-sandalwood-border/80 bg-paper px-3.5 py-1.5 shadow-sacred-xs sm:left-7">
          <LotusEmblem size={14} className="text-gold-antique" />
          <span className="font-devanagari text-xs font-semibold text-ink">सत्सङ्ग</span>
          <span className="text-[10px] text-ink-muted">·</span>
          <span className="text-xs font-semibold tracking-wide text-peacock-deep">
            Satsang
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant="peacock" className="shadow-2xs text-[11px] font-semibold">
                Devotional Fellowship
              </Badge>
              <span className="text-xs font-serif italic text-gold-ink">
                Remember Him. Stay Connected.
              </span>
            </div>

            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl text-balance">
              {user ? `Hare Krishna, ${user.displayName}` : "Sacred Spiritual Association"}
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-ink-muted text-pretty">
              A peaceful devotional sanctuary where sincere devotees unite in Krishna consciousness.
              Explore community circles, share realizations, inquire on philosophy, and chant in quiet harmony.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 sm:self-start lg:self-center">
            {user ? (
              <>
                <Button
                  variant="primary"
                  size="md"
                  onClick={onAskQuestionClick}
                  className="rounded-xl shadow-xs active:scale-[0.98] font-semibold"
                >
                  <MessageSquare className="size-4 mr-1.5 text-gold-antique" aria-hidden={true} />
                  <span>Ask Question / Share</span>
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  onClick={onCreateRoomClick}
                  className="rounded-xl border border-sandalwood-border hover:border-gold-border font-medium"
                >
                  <Plus className="size-4 mr-1.5 text-peacock-deep" aria-hidden={true} />
                  <span>Create Room</span>
                </Button>
              </>
            ) : (
              <Link
                href="/auth?next=/rooms"
                className={buttonStyles({
                  variant: "primary",
                  size: "md",
                  className: "rounded-xl font-semibold shadow-xs",
                })}
              >
                <span>Sign in for Devotional Fellowship</span>
                <ArrowRight className="size-4 ml-1.5" />
              </Link>
            )}
          </div>
        </div>

        {/* 5 Seamless Sub-navigation Tabs */}
        <nav
          aria-label="Satsang modules"
          className="mt-6 flex flex-wrap items-center gap-2 border-t border-sandalwood-border/60 pt-5"
        >
          <button
            type="button"
            onClick={() => onTabChange("communities")}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
              activeTab === "communities"
                ? "bg-peacock-deep text-paper shadow-2xs"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:border-peacock-deep/40 hover:text-ink"
            }`}
          >
            <Users className="size-3.5" aria-hidden={true} />
            <span>Communities &amp; Rooms</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange("discussions")}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
              activeTab === "discussions"
                ? "bg-peacock-deep text-paper shadow-2xs"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:border-peacock-deep/40 hover:text-ink"
            }`}
          >
            <MessageSquare className="size-3.5" aria-hidden={true} />
            <span>Spiritual Q&amp;A &amp; Realizations</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange("events")}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
              activeTab === "events"
                ? "bg-peacock-deep text-paper shadow-2xs"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:border-peacock-deep/40 hover:text-ink"
            }`}
          >
            <Calendar className="size-3.5" aria-hidden={true} />
            <span>Scheduled Gatherings</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange("group-japa")}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
              activeTab === "group-japa"
                ? "bg-peacock-deep text-paper shadow-2xs"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:border-peacock-deep/40 hover:text-ink"
            }`}
          >
            <Flame className="size-3.5" aria-hidden={true} />
            <span>Group Japa</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange("resources")}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
              activeTab === "resources"
                ? "bg-peacock-deep text-paper shadow-2xs"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:border-peacock-deep/40 hover:text-ink"
            }`}
          >
            <BookOpen className="size-3.5" aria-hidden={true} />
            <span>Devotional Resources</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
