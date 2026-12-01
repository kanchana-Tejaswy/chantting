"use client";

import * as React from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  Layers,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LotusEmblem, ManuscriptDivider } from "@/components/sacred/ornaments";
import { MotionReveal } from "@/components/ui/motion-reveal";
import { ambientAudio } from "@/lib/chant/ambient-audio";
import { cn } from "@/lib/cn";

export function LandingProblem() {
  const [isPlayingTanpura, setIsPlayingTanpura] = React.useState(false);

  React.useEffect(() => {
    return () => {
      try {
        ambientAudio.stopTanpura();
      } catch {
        // Safe unmount
      }
    };
  }, []);

  const handleToggleTanpura = () => {
    if (isPlayingTanpura) {
      ambientAudio.stopTanpura();
      setIsPlayingTanpura(false);
    } else {
      ambientAudio.startTanpura(0.35);
      setIsPlayingTanpura(true);
    }
  };
  return (
    <section
      id="problem"
      className="relative mx-auto max-w-6xl px-4 py-14 xs:px-5 xs:py-18 sm:px-8 sm:py-28"
    >
      <ManuscriptDivider className="mb-10 sm:mb-14 opacity-40" />

      {/* Section Header */}
      <MotionReveal className="mx-auto max-w-3xl text-center">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#C29438]/35 bg-[#24171B]/90 px-3.5 py-1 text-xs font-medium text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.3)] transition-transform duration-300 hover:scale-[1.02]">
          <LotusEmblem size={13} className="text-[#C29438]" />
          <span>What We Solve · साधना का समाधान</span>
        </div>

        <h2 className="mt-5 font-display text-2xl xs:text-3xl font-semibold tracking-tight text-white text-balance sm:text-4xl lg:text-5xl">
          The Devotional Dilemma: Why SMARAN Exists
        </h2>

        <p className="mt-4 sm:mt-5 text-sm xs:text-base leading-relaxed text-slate-300 text-pretty sm:text-lg">
          Chanting the holy names should bring stillness, clarity, and heartfelt
          remembrance—not anxiety, commercial noise, or guilt. Here is how SMARAN
          quietly solves the four modern obstacles to daily Japa.
        </p>
      </MotionReveal>

      {/* 4 Bespoke Devotional Solution Artifacts — Linear / Stripe Design Quality */}
      <div className="mt-12 sm:mt-16 grid gap-6 lg:grid-cols-2">
        {/* =========================================================================
            Artifact 1: Missed-Day Guilt -> Peaceful Daily Rollover
           ========================================================================= */}
        <MotionReveal delayMs={30} className="h-full">
          <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.08] bg-[#1C1417]/85 p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-[transform,box-shadow,border-color,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:border-[#C29438]/50 hover:bg-[#23181C]/95 hover:shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div>
              {/* Header Badge & Icon */}
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-[#7A2638]/25 bg-[#281A1F] text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-[transform,border-color] duration-300 ease-out group-hover:scale-105 group-hover:border-[#C29438]/40">
                  <RotateCcw className="size-5" strokeWidth={1.75} aria-hidden={true} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C29438]/20 bg-[#281A1F]/70 px-3 py-1 text-[11px] font-medium text-[#E8A4B2]">
                  <RotateCcw className="size-3 text-[#C29438]" aria-hidden={true} />
                  <span>The Rollover Engine</span>
                </span>
              </div>

              {/* Title & Core Copy */}
              <h3 className="mt-5 font-display text-xl sm:text-2xl font-semibold text-white">
                From Missed-Day Guilt to Peaceful Return
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-300 text-pretty">
                Rigid habit apps shame you with broken streaks and failure counters when life
                interrupts your morning rhythm. SMARAN replaces guilt with compassionate continuity.
              </p>

              {/* Tangible Micro-UI: Live Daily Rollover Ledger Preview */}
              <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#120C0E]/90 p-4 shadow-inner">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-[11px]">
                  <span className="font-medium text-slate-400">Yesterday: 11 of 16 completed</span>
                  <span className="font-semibold text-[#E5C378]">5 pending rounds</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-2">
                    <span className="block text-[10px] text-slate-400">Base Goal</span>
                    <span className="font-serif text-sm sm:text-base font-bold text-white tabular-nums">16</span>
                  </div>
                  <div className="rounded-xl border border-[#C29438]/20 bg-[#C29438]/10 p-2">
                    <span className="block text-[10px] text-[#E5C378]">Rollover</span>
                    <span className="font-serif text-sm sm:text-base font-bold text-[#E5C378] tabular-nums">+5</span>
                  </div>
                  <div className="rounded-xl border border-[#7A2638]/30 bg-[#281A1F] p-2">
                    <span className="block text-[10px] text-slate-300">Today&apos;s Target</span>
                    <span className="font-serif text-sm sm:text-base font-bold text-[#E5C378] tabular-nums">21</span>
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[11px] font-medium text-slate-400">
                  <span className="text-[#E8A4B2]">Discipline built on peaceful return</span> · Never on guilt or broken streaks
                </p>
              </div>
            </div>

            {/* Bottom Proof Strip */}
            <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
              <span className="text-slate-400 text-[11px]">4 policies: Auto, Optional, Fresh Daily, Custom Cap</span>
              <span className="font-medium text-[#E5C378] flex items-center gap-1">
                <CheckCircle2 className="size-3.5 text-[#C29438]" aria-hidden={true} />
                <span>Zero Penalty</span>
              </span>
            </div>
          </div>
        </MotionReveal>

        {/* =========================================================================
            Artifact 2: Ads & Noise -> Dṛṣṭi Darshan Sanctum
           ========================================================================= */}
        <MotionReveal delayMs={60} className="h-full">
          <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.08] bg-[#1C1417]/85 p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-[transform,box-shadow,border-color,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:border-[#C29438]/50 hover:bg-[#23181C]/95 hover:shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div>
              {/* Header Badge & Icon */}
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-[#7A2638]/25 bg-[#281A1F] text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-[transform,border-color] duration-300 ease-out group-hover:scale-105 group-hover:border-[#C29438]/40">
                  <Sparkles className="size-5" strokeWidth={1.75} aria-hidden={true} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C29438]/20 bg-[#281A1F]/70 px-3 py-1 text-[11px] font-medium text-[#E8A4B2]">
                  <Volume2 className="size-3 text-[#C29438]" aria-hidden={true} />
                  <span>Dṛṣṭi Sanctum</span>
                </span>
              </div>

              {/* Title & Core Copy */}
              <h3 className="mt-5 font-display text-xl sm:text-2xl font-semibold text-white">
                A Sacred Refuge Free from Distractions
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-300 text-pretty">
                Most digital counters are packed with banner ads, trackers, and jarring pop-ups
                that destroy focus right when your mind seeks sacred stillness.
              </p>

              {/* Tangible Micro-UI: Atmospheric Sanctum Sound & Darshan Card */}
              <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#120C0E]/90 p-4 shadow-inner">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    <span className="text-xs font-semibold text-white">Ad-Free Darshan Active</span>
                  </div>
                  <span className="text-[11px] font-medium text-[#E5C378]">Pure Sanctuary</span>
                </div>

                <button
                  type="button"
                  onClick={handleToggleTanpura}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 transition-all duration-200 hover:border-[#C29438]/40 hover:bg-[#C29438]/10 active:scale-[0.98] cursor-pointer text-left"
                  title={isPlayingTanpura ? "Pause Tanpura preview" : "Listen to sacred Tanpura drone preview"}
                >
                  <div className="flex items-center gap-2.5">
                    <Volume2 className={cn("size-4 transition-colors", isPlayingTanpura ? "text-[#E5C378]" : "text-[#C29438]")} aria-hidden={true} />
                    <div>
                      <span className="block text-xs font-medium text-slate-200">
                        Tanpura Drone (C# Sa-Pa)
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {isPlayingTanpura ? "Playing live drone · Tap to mute" : "Tap to preview acoustic stillness"}
                      </span>
                    </div>
                  </div>
                  <span className="flex items-end gap-0.5 h-3.5 px-1">
                    <span className={cn("w-0.5 rounded-full bg-[#E5C378] transition-all", isPlayingTanpura ? "h-3 animate-pulse" : "h-1 opacity-40")} />
                    <span className={cn("w-0.5 rounded-full bg-[#E5C378] transition-all", isPlayingTanpura ? "h-4 animate-pulse delay-75" : "h-1.5 opacity-40")} />
                    <span className={cn("w-0.5 rounded-full bg-[#E5C378] transition-all", isPlayingTanpura ? "h-2.5 animate-pulse delay-150" : "h-1 opacity-40")} />
                  </span>
                </button>

                <p className="mt-2.5 text-center text-[11px] font-medium text-slate-400">
                  <span className="text-[#E8A4B2]">Zero commercial pop-ups</span> · Sacred Vrindavan darshan · One-pointed remembrance
                </p>
              </div>
            </div>

            {/* Bottom Proof Strip */}
            <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
              <span className="text-slate-400 text-[11px]">Desktop &amp; Mobile Darshan Sanctum</span>
              <span className="font-medium text-[#E5C378] flex items-center gap-1">
                <CheckCircle2 className="size-3.5 text-[#C29438]" aria-hidden={true} />
                <span>100% Ad-Free</span>
              </span>
            </div>
          </div>
        </MotionReveal>

        {/* =========================================================================
            Artifact 3: Lost Counts in Transit -> Persistent Remainder Engine
           ========================================================================= */}
        <MotionReveal delayMs={90} className="h-full">
          <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.08] bg-[#1C1417]/85 p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-[transform,box-shadow,border-color,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:border-[#C29438]/50 hover:bg-[#23181C]/95 hover:shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div>
              {/* Header Badge & Icon */}
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-[#7A2638]/25 bg-[#281A1F] text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-[transform,border-color] duration-300 ease-out group-hover:scale-105 group-hover:border-[#C29438]/40">
                  <Layers className="size-5" strokeWidth={1.75} aria-hidden={true} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C29438]/20 bg-[#281A1F]/70 px-3 py-1 text-[11px] font-medium text-[#E8A4B2]">
                  <Layers className="size-3 text-[#C29438]" aria-hidden={true} />
                  <span>The Remainder Engine</span>
                </span>
              </div>

              {/* Title & Core Copy */}
              <h3 className="mt-5 font-display text-xl sm:text-2xl font-semibold text-white">
                Every Single Holy Name Preserved
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-300 text-pretty">
                Devotees often chant on buses or during walks without a mala. Typical apps
                discard partial counts (e.g. 40 names). SMARAN protects every single syllable.
              </p>

              {/* Tangible Micro-UI: Bead Math & Remainder Preview */}
              <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#120C0E]/90 p-4 shadow-inner">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-[11px]">
                  <span className="font-medium text-slate-400">Chanted in transit</span>
                  <span className="font-semibold text-white">40 names saved</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-center text-xs">
                  <div className="flex-1 rounded-xl border border-white/[0.05] bg-white/[0.02] p-2">
                    <span className="block text-[10px] text-slate-400">Transit</span>
                    <span className="font-serif text-sm font-bold text-white tabular-nums">40</span>
                  </div>
                  <span className="text-slate-500 font-bold">+</span>
                  <div className="flex-1 rounded-xl border border-white/[0.05] bg-white/[0.02] p-2">
                    <span className="block text-[10px] text-slate-400">Evening</span>
                    <span className="font-serif text-sm font-bold text-white tabular-nums">68</span>
                  </div>
                  <span className="text-slate-500 font-bold">=</span>
                  <div className="flex-1 rounded-xl border border-[#7A2638]/40 bg-[#281A1F] p-2">
                    <span className="block text-[10px] text-[#E5C378]">Completed</span>
                    <span className="font-serif text-sm font-bold text-[#E5C378] tabular-nums">1 Round</span>
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[11px] font-medium text-slate-400">
                  <span className="text-[#E8A4B2]">Remainder persists across sessions &amp; days</span> · Exactly 108 names per round
                </p>
              </div>
            </div>

            {/* Bottom Proof Strip */}
            <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
              <span className="text-slate-400 text-[11px]">Supports clickers, keyboard &amp; touch</span>
              <span className="font-medium text-[#E5C378] flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-[#C29438]" aria-hidden={true} />
                <span>Zero Lost Mantras</span>
              </span>
            </div>
          </div>
        </MotionReveal>

        {/* =========================================================================
            Artifact 4: Vanity Competitions -> Sacred Privacy & Fellowship
           ========================================================================= */}
        <MotionReveal delayMs={120} className="h-full">
          <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.08] bg-[#1C1417]/85 p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-[transform,box-shadow,border-color,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:border-[#C29438]/50 hover:bg-[#23181C]/95 hover:shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div>
              {/* Header Badge & Icon */}
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-[#7A2638]/25 bg-[#281A1F] text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-[transform,border-color] duration-300 ease-out group-hover:scale-105 group-hover:border-[#C29438]/40">
                  <Lock className="size-5" strokeWidth={1.75} aria-hidden={true} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C29438]/20 bg-[#281A1F]/70 px-3 py-1 text-[11px] font-medium text-[#E8A4B2]">
                  <ShieldCheck className="size-3 text-[#C29438]" aria-hidden={true} />
                  <span>Sacred Trust</span>
                </span>
              </div>

              {/* Title & Core Copy */}
              <h3 className="mt-5 font-display text-xl sm:text-2xl font-semibold text-white">
                Devotion Is an Offering, Not a Competition
              </h3>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-300 text-pretty">
                Modern tools turn spiritual life into a spectator sport with public leaderboards
                and rankings that feed ego. SMARAN treats your spiritual discipline with reverence.
              </p>

              {/* Tangible Micro-UI: Security Lock & Circle Preview */}
              <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#120C0E]/90 p-4 shadow-inner">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="size-3.5 text-[#C29438]" aria-hidden={true} />
                    <span className="text-xs font-semibold text-white">Private by Default</span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400">PostgreSQL RLS Active</span>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                  <span className="text-xs text-slate-300">Public Leaderboards &amp; Vanity Badges</span>
                  <span className="rounded-md bg-red-950/40 border border-red-500/30 px-2 py-0.5 text-[10px] font-bold text-red-300">
                    Strictly Excluded
                  </span>
                </div>

                <p className="mt-2.5 text-center text-[11px] font-medium text-slate-400">
                  <span className="text-[#E8A4B2]">Your sādhana is strictly between you and Krishna</span> · Sincere fellowship in private Satsang
                </p>
              </div>
            </div>

            {/* Bottom Proof Strip */}
            <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
              <span className="text-slate-400 text-[11px]">Private journal, vows &amp; metrics</span>
              <span className="font-medium text-[#E5C378] flex items-center gap-1">
                <Users className="size-3.5 text-[#C29438]" aria-hidden={true} />
                <span>Opt-In Satsang Only</span>
              </span>
            </div>
          </div>
        </MotionReveal>
      </div>
    </section>
  );
}
