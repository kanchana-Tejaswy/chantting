"use client";

import * as React from "react";
import Link from "next/link";
import {
  Flame,
  Clock,
  Users,
  ShieldCheck,
  Plus,
  ArrowRight,
  Heart,
  Check,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { GroupJapaSession } from "@/lib/satsang/types";

export interface GroupJapaSectionProps {
  initialSessions: GroupJapaSession[];
  user: { id: string; displayName: string } | null;
  roomId?: string | null;
  onRefresh?: () => void;
}

export function GroupJapaSection({
  initialSessions,
  user,
  roomId = null,
  onRefresh,
}: GroupJapaSectionProps) {
  const [sessions, setSessions] = React.useState<GroupJapaSession[]>(initialSessions);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [intention, setIntention] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [duration, setDuration] = React.useState("30");
  const [aspiration, setAspiration] = React.useState("4");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [joiningId, setJoiningId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const combined = new Date(`${startDate}T${startTime || "05:30"}:00Z`);
      if (isNaN(combined.getTime())) {
        throw new Error("Please select a valid date and time.");
      }

      const res = await fetch("/api/satsang/group-japa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          title,
          intention: intention || null,
          scheduledStart: combined.toISOString(),
          durationMinutes: Number.parseInt(duration, 10),
          targetRoundAspiration: aspiration ? Number.parseInt(aspiration, 10) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to create Group Japa gathering.");
      }

      setTitle("");
      setIntention("");
      setIsCreateOpen(false);
      setFeedback("Group Japa gathering initiated. Devotees may now unite in collective chanting.");
      onRefresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating session.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleJoin = async (session: GroupJapaSession) => {
    if (!user || joiningId) return;
    setJoiningId(session.id);
    const willJoin = !session.is_participating;

    // Optimistic toggle
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== session.id) return s;
        return {
          ...s,
          is_participating: willJoin,
          participant_count: willJoin ? s.participant_count + 1 : Math.max(0, s.participant_count - 1),
        };
      })
    );

    try {
      await fetch("/api/satsang/group-japa/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          status: willJoin ? "registered" : "left",
        }),
      });
    } catch {
      onRefresh?.();
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Devotional Privacy Banner */}
      <div className="rounded-2xl border border-peacock-green/30 bg-tulsi-wash p-4.5 text-xs text-peacock-ink sm:p-5 flex items-start gap-3 shadow-2xs">
        <ShieldCheck className="size-5 shrink-0 text-peacock-deep mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-peacock-deep text-sm">
            Sacred Collective Intention · Strict Devotional Privacy
          </p>
          <p className="leading-relaxed text-ink-muted">
            Group Japa unites our sincere prayers for collective spiritual elevation.
            <strong> Your individual round counts and chanting ledger remain 100% private.</strong>{" "}
            SMARAN has no public leaderboards or competitive ranking—devotion is an offering of love to Sri Krishna.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">Group Japa Gatherings</h2>
          <p className="text-xs text-ink-muted">
            Chant simultaneously with fellow devotees worldwide in quiet meditative synchrony.
          </p>
        </div>

        {user && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="rounded-xl shadow-xs font-semibold shrink-0"
          >
            <Plus className="size-3.5 mr-1.5 text-gold-antique" aria-hidden={true} />
            <span>Create Group Japa</span>
          </Button>
        )}
      </div>

      {feedback && (
        <div role="status" className="rounded-xl border border-peacock-green/25 bg-tulsi-wash p-3.5 text-xs text-peacock-ink">
          {feedback}
        </div>
      )}

      {sessions.length === 0 ? (
        <Card surface="linen" className="rounded-2xl p-8 text-center">
          <Flame className="mx-auto size-8 text-gold-antique opacity-70 mb-2" />
          <h3 className="font-serif text-lg font-semibold text-ink">No active Group Japa gatherings</h3>
          <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
            Organize a collective japa circle for your sangha with a prayerful intention.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sessions.map((s) => {
            const start = new Date(s.scheduled_start);
            const dateStr = start.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            });
            const timeStr = start.toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <Card
                key={s.id}
                surface="elevated"
                className="flex flex-col justify-between rounded-[20px] border border-sandalwood-border/80 bg-paper p-5 transition-shadow hover:shadow-sacred-xs"
              >
                <CardHeader className="p-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="peacock" className="text-[10px] shadow-2xs font-semibold">
                      Group Japa
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                      <Users className="size-3 text-gold-antique" />
                      <span>{s.participant_count} chanting</span>
                    </span>
                  </div>

                  <CardTitle className="font-serif text-lg font-semibold text-ink line-clamp-1 pt-1">
                    {s.title}
                  </CardTitle>

                  <div className="space-y-1 text-xs text-ink-muted">
                    <div className="flex items-center gap-1.5 font-medium text-ink">
                      <Clock className="size-3.5 text-peacock-deep" />
                      <span>{dateStr} at {timeStr}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span>{s.duration_minutes} minutes duration</span>
                      {s.target_round_aspiration && (
                        <span>· Aspiration: {s.target_round_aspiration} rounds</span>
                      )}
                    </div>
                  </div>

                  {s.intention && (
                    <div className="rounded-xl border border-gold-border/60 bg-gold-wash/50 p-2.5 text-xs text-ink-muted mt-2">
                      <span className="font-semibold text-gold-ink flex items-center gap-1 text-[11px] mb-0.5">
                        <Heart className="size-3 text-gold-antique" /> Devotional Intention:
                      </span>
                      <p className="line-clamp-2 italic text-ink">{s.intention}</p>
                    </div>
                  )}
                </CardHeader>

                <CardFooter className="p-0 mt-5 pt-3 border-t border-sandalwood-border/60">
                  <div className="flex w-full items-center gap-2">
                    {user ? (
                      <Button
                        variant={s.is_participating ? "secondary" : "outline"}
                        size="sm"
                        disabled={joiningId === s.id}
                        onClick={() => void handleToggleJoin(s)}
                        className="rounded-xl text-xs font-semibold flex-1"
                      >
                        {s.is_participating ? (
                          <>
                            <Check className="size-3.5 mr-1 text-peacock-deep" />
                            <span>Registered</span>
                          </>
                        ) : (
                          <span>Join Gathering</span>
                        )}
                      </Button>
                    ) : (
                      <span className="text-xs text-ink-muted italic">Sign in to join</span>
                    )}

                    <Link
                      href="/sadhana/chant"
                      className={buttonStyles({
                        variant: "primary",
                        size: "sm",
                        className: "rounded-xl text-xs font-semibold shrink-0 shadow-xs",
                      })}
                    >
                      <Flame className="size-3.5 mr-1" />
                      <span>Chant Now</span>
                    </Link>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Group Japa Dialog */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent
            title="Create Group Japa Gathering"
            description="Invite devotees to chant together with a unified prayerful intention."
          >
            <form onSubmit={(e) => void handleCreateSession(e)} className="space-y-4">
              <FormField id="japa-title" label="Gathering Title" required>
                <Input
                  id="japa-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Kartik Morning 16-Round Japa Sangha"
                  required
                  minLength={3}
                  maxLength={140}
                />
              </FormField>

              <FormField id="japa-intention" label="Devotional Intention (Prayer)">
                <Textarea
                  id="japa-intention"
                  value={intention}
                  onChange={(e) => setIntention(e.target.value)}
                  placeholder="e.g. For pure devotional remembrance and spiritual strength for all devotees..."
                  rows={2}
                  maxLength={500}
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="japa-date" label="Date" required>
                  <Input
                    id="japa-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </FormField>

                <FormField id="japa-time" label="Time" required>
                  <Input
                    id="japa-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="japa-dur" label="Duration (minutes)">
                  <Input
                    id="japa-dur"
                    type="number"
                    min={5}
                    max={240}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </FormField>

                <FormField id="japa-asp" label="Aspirational Rounds (optional)">
                  <Input
                    id="japa-asp"
                    type="number"
                    min={1}
                    max={64}
                    value={aspiration}
                    onChange={(e) => setAspiration(e.target.value)}
                  />
                </FormField>
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-kumkum/30 bg-kumkum-wash p-3 text-xs text-kumkum">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={isSubmitting}
                >
                  Create Gathering
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
