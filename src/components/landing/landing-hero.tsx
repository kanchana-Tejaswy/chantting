import Link from "next/link";
import { ArrowRight, Flame, ShieldCheck, Sparkles } from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { VeoHeroBackground } from "@/components/sacred/veo-media-frame";
import { MotionReveal } from "@/components/ui/motion-reveal";

export function LandingHero() {
  return (
    <section className="relative flex min-h-[calc(100dvh-7.25rem-env(safe-area-inset-bottom))] items-center overflow-hidden border-b border-white/[0.08] bg-[#140E10] text-white lg:min-h-[calc(100dvh-3.5rem-1px)]">
      <VeoHeroBackground
        videoSrc="/media/vrindavan-lake-boat.mp4"
        alt="Tranquil Vrindavan twilight lake with a wooden devotional boat drifting across calm water"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl gap-8 px-4 pt-8 pb-14 xs:px-5 xs:pt-10 sm:px-8 sm:pt-14 sm:pb-20 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-14 lg:py-20">
        {/* Left Column: Heading, Devotional Pitch & CTAs with Bidirectional Scroll Reveal */}
        <MotionReveal className="flex flex-col items-start">
          <div
            style={{ animationDelay: "50ms" }}
            className="animate-hero-fade-in inline-flex items-center gap-2 rounded-full border border-[#C29438]/35 bg-[#24171B]/80 px-3.5 py-1 text-xs font-medium text-[#E5C378] backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.3)] transition-transform duration-300 hover:scale-[1.02]"
          >
            <LotusEmblem size={13} className="text-[#C29438]" />
            <span> devotional platform</span>
          </div>

          <h1
            style={{ animationDelay: "130ms" }}
            className="animate-hero-fade-in mt-5 font-display text-4xl xs:text-5xl font-semibold leading-[1.08] tracking-tight text-white text-balance drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:text-6xl lg:text-7xl"
          >
            SMARAN
            <span className="mt-2 block font-devanagari text-xl xs:text-2xl font-normal text-[#E5C378] sm:text-3xl lg:text-4xl">
              स्मरण
            </span>
          </h1>

          <p
            style={{ animationDelay: "210ms" }}
            className="animate-hero-fade-in mt-3 font-serif text-base xs:text-lg font-medium tracking-wide text-[#F3E2B8]/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)] sm:text-2xl"
          >
            One mantra at a time.
          </p>

          <p
            style={{ animationDelay: "290ms" }}
            className="animate-hero-fade-in mt-4 sm:mt-5 max-w-xl text-sm xs:text-base leading-relaxed text-slate-300 text-pretty drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] sm:text-lg"
          >
            A peaceful space to build your chanting practice, deepen your devotion
            and stay connected with Krishna.
          </p>

          <div
            style={{ animationDelay: "370ms" }}
            className="animate-hero-fade-in mt-7 sm:mt-8 flex w-full flex-col xs:w-auto xs:flex-row xs:flex-wrap items-stretch xs:items-center gap-3 xs:gap-3.5"
          >
            <Link
              href="/auth?next=/sadhana"
              className="group inline-flex h-11 w-full xs:w-auto items-center justify-center gap-2 rounded-xl border border-[#9E364C]/50 bg-[#7A2638] px-6 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(122,38,56,0.45),inset_0_1px_0_rgba(255,255,255,0.25)] transition-[transform,background-color,box-shadow] duration-200 hover:bg-[#641C2C] hover:shadow-[0_6px_28px_rgba(122,38,56,0.65)] active:scale-[0.97]"
            >
              <Flame className="size-4 text-[#E5C378]" aria-hidden="true" />
              <span>Begin Your Journey</span>
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-1.5"
                aria-hidden="true"
              />
            </Link>
            <a
              href="#experience"
              className="inline-flex h-11 w-full xs:w-auto items-center justify-center rounded-xl border border-white/20 bg-white/[0.06] px-5 text-sm font-medium text-slate-100 backdrop-blur-md transition-[transform,background-color,border-color,color] duration-200 hover:border-[#C29438]/50 hover:bg-[#7A2638]/20 hover:text-white active:scale-[0.97]"
            >
              Explore SMARAN
            </a>
          </div>

          <div
            style={{ animationDelay: "450ms" }}
            className="animate-hero-fade-in mt-7 sm:mt-8 flex w-full flex-col xs:flex-row xs:flex-wrap items-start xs:items-center gap-x-6 gap-y-2 border-t border-white/[0.12] pt-5 sm:pt-6 text-xs text-slate-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck
                className="size-4 text-[#E5C378]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Private chanting records by default
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles
                className="size-4 text-[#E5C378]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Technology in service of devotion
            </span>
          </div>
        </MotionReveal>

        {/* Right Column: Contemplative Sanctum Mahamantra & Sacred Darshan Card with Bidirectional Scroll Reveal */}
        <MotionReveal
          delayMs={120}
          className="relative mx-auto w-full max-w-md lg:mx-0"
        >
          <div className="animate-float-slow relative overflow-hidden rounded-3xl border border-white/[0.14] bg-[#1E1518]/90 p-4 xs:p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6 transition-all duration-500 hover:border-[#C29438]/40 hover:shadow-[0_28px_70px_rgba(0,0,0,0.7)]">
            {/* Ambient illumination */}
            <div
              aria-hidden="true"
              className="animate-sacred-glow pointer-events-none absolute -top-24 -right-24 size-60 rounded-full bg-[#C29438]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="animate-sacred-glow pointer-events-none absolute -bottom-24 -left-24 size-60 rounded-full bg-[#7A2638]/30 blur-3xl"
              style={{ animationDelay: "4s" }}
            />

            <div className="relative z-10 flex flex-col">
              {/* Sacred Darshan Painting of Sri Krishna */}
              <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#C29438]/35 bg-[#0F0A0C] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-all duration-500 hover:border-[#C29438]/60 hover:shadow-[0_12px_36px_rgba(194,148,56,0.22)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/media/krishna-flute-vrindavan.jpg"
                  alt="Bhagavan Sri Krishna playing the flute under the kadamba tree by the Yamuna with peaceful cows in Vrindavan"
                  className="size-full object-cover object-[center_35%] transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                />
                {/* Subtle soft vignette & bottom gradient to blend gently */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1E1518] via-transparent to-black/20"
                />

                {/* Top Devotional Pill */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full border border-[#C29438]/40 bg-[#140E10]/85 px-2.5 py-1 text-[11px] font-medium text-[#E5C378] backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-transform duration-200 group-hover:scale-105">
                  <LotusEmblem size={12} className="text-[#C29438]" />
                  <span></span>
                </div>
              </div>

              {/* Sacred Guiding Verse: Bhagavad Gita 12.8 */}
              <div className="mt-4 w-full space-y-3 rounded-2xl border border-white/[0.08] bg-[#120B0E]/80 px-3.5 py-4 xs:px-4 xs:py-4.5 text-center backdrop-blur-sm transition-all duration-300 hover:border-[#C29438]/30 hover:bg-[#120B0E]/90">
                <p
                  lang="sa"
                  className="font-devanagari text-[15px] xs:text-base sm:text-[17px] leading-[1.8] font-medium text-[#F3E2B8] drop-shadow-sm"
                >
                  मय्येव मन आधत्स्व मयि बुद्धिं निवेशय।
                  <br />
                  निवसिष्यसि मय्येव अत ऊर्ध्वं न संशयः॥
                </p>

                <p className="font-serif text-[11px] xs:text-xs leading-relaxed tracking-wide text-[#D6CFC7] italic">
                  Mayyeva mana ādhatsva mayi buddhiṁ niveśaya |
                  <br />
                  Nivasiṣyasi mayyeva ata ūrdhvaṁ na saṁśayaḥ ||
                </p>

                <div
                  aria-hidden="true"
                  className="mx-auto h-px w-20 bg-[#C29438]/30"
                />

                <p className="mx-auto max-w-sm text-xs xs:text-[13px] leading-relaxed text-slate-200/90 text-pretty">
                  &ldquo;Fix your mind on Me and place your intellect in Me.
                  Thereafter, you will live in Me. Of this, there is no
                  doubt.&rdquo;
                </p>

                <div className="pt-1.5 border-t border-white/[0.06] space-y-0.5">
                  <p className="text-xs font-semibold tracking-[0.2em] text-[#E5C378] uppercase">
                    <strong>BHAGAVAD GĪTĀ</strong>
                  </p>
                  <p className="text-xs tracking-wide text-slate-300">
                    Chapter 12 · Verse 8
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.06] space-y-1.5 text-left">
                  <p className="text-[11px] font-semibold tracking-wide text-[#E5C378]/90">
                    Purport — A. C. Bhaktivedanta Swami Prabhupada
                  </p>
                  <p className="text-[11px] xs:text-xs leading-relaxed text-[#D6CFC7]/90 text-pretty">
                    &ldquo;Living in Krishna&rdquo; does not mean merging into a
                    formless light or losing your identity—it means living in a
                    direct, personal relationship with Krishna through
                    devotional service (bhakti).
                  </p>
                  <p className="text-[11px] xs:text-xs leading-relaxed text-[#D6CFC7]/90 text-pretty">
                    When you constantly remember Krishna and engage your
                    intelligence in His service, you live spiritually with Him
                    right now, even while in this world, and return to His
                    eternal abode.
                  </p>
                </div>
              </div>

              {/* Japa Bead Rhythm Indicator */}
              <div className="mt-4 flex w-full flex-col xs:flex-row items-start xs:items-center justify-between gap-2.5 xs:gap-3 border-t border-white/[0.08] pt-3 text-left">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                    Daily Sādhana Rhythm
                  </span>
                  <p className="text-xs xs:text-sm font-semibold text-white">
                    108 Beads · 16 Rounds Target
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#7A2638]/40 bg-[#7A2638]/20 px-3 py-1 text-xs font-medium text-[#E8A4B2] shadow-sm">
                  <span className="animate-sacred-pulse size-2 rounded-full bg-[#9E364C]" />
                  <span>Sacred Japa</span>
                </div>
              </div>
            </div>
          </div>
        </MotionReveal>
      </div>
    </section>
  );
}
