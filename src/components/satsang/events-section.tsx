"use client";

import * as React from "react";
import {
  Calendar,
  Clock,
  Users,
  Check,
  Plus,
  MapPin,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { SatsangEvent } from "@/lib/satsang/types";

export interface EventsSectionProps {
  initialEvents: SatsangEvent[];
  user: { id: string; displayName: string } | null;
  roomId?: string | null;
  onRefresh?: () => void;
}

export function EventsSection({
  initialEvents,
  user,
  roomId = null,
  onRefresh,
}: EventsSectionProps) {
  const [events, setEvents] = React.useState<SatsangEvent[]>(initialEvents);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [topic, setTopic] = React.useState("Gita & Bhakti Satsang");
  const [eventDate, setEventDate] = React.useState("");
  const [eventTime, setEventTime] = React.useState("");
  const [duration, setDuration] = React.useState("60");
  const [locationInfo, setLocationInfo] = React.useState("Virtual Satsang Room");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [rsvpLoading, setRsvpLoading] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const combinedDate = new Date(`${eventDate}T${eventTime || "06:00"}:00Z`);
      if (isNaN(combinedDate.getTime())) {
        throw new Error("Please select a valid date and time.");
      }

      const res = await fetch("/api/satsang/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          title,
          description: description || null,
          topic,
          eventDate: combinedDate.toISOString(),
          durationMinutes: Number.parseInt(duration, 10),
          locationInfo: locationInfo || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Could not create event.");
      }

      setTitle("");
      setDescription("");
      setIsCreateOpen(false);
      setFeedback("Devotional gathering scheduled successfully.");
      onRefresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to schedule event.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRsvp = async (eventId: string, status: "going" | "interested" | "not_attending") => {
    if (!user || rsvpLoading) return;
    setRsvpLoading(eventId);

    // Optimistic update
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        const prevStatus = ev.my_rsvp;
        let delta = 0;
        if (status === "going" && prevStatus !== "going") delta = 1;
        if (status !== "going" && prevStatus === "going") delta = -1;
        return {
          ...ev,
          my_rsvp: status,
          participant_count: Math.max(0, ev.participant_count + delta),
        };
      })
    );

    try {
      await fetch("/api/satsang/events/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, status }),
      });
    } catch {
      // Revert if error
      onRefresh?.();
    } finally {
      setRsvpLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">Scheduled Devotional Gatherings</h2>
          <p className="text-xs text-ink-muted">
            Online and community satsangs, morning japa circles, and Bhagavad Gītā discourses.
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
            <span>Schedule Gathering</span>
          </Button>
        )}
      </div>

      {feedback && (
        <div role="status" className="rounded-xl border border-peacock-green/25 bg-tulsi-wash p-3.5 text-xs text-peacock-ink">
          {feedback}
        </div>
      )}

      {events.length === 0 ? (
        <Card surface="linen" className="rounded-2xl p-8 text-center">
          <Calendar className="mx-auto size-8 text-gold-antique opacity-70 mb-2" />
          <h3 className="font-serif text-lg font-semibold text-ink">No upcoming gatherings scheduled</h3>
          <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
            Organize a sacred study circle, kirtan session, or morning japa gathering for your community.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const evDate = new Date(ev.event_date);
            const dateStr = evDate.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            });
            const timeStr = evDate.toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <Card
                key={ev.id}
                surface="elevated"
                className="flex flex-col justify-between rounded-[20px] border border-sandalwood-border/80 bg-paper p-5 transition-shadow hover:shadow-sacred-xs"
              >
                <CardHeader className="p-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="peacock" className="text-[10px] shadow-2xs font-semibold">
                      {ev.topic}
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                      <Users className="size-3 text-gold-antique" />
                      <span>{ev.participant_count} attending</span>
                    </span>
                  </div>

                  <CardTitle className="font-serif text-lg font-semibold text-ink line-clamp-1 pt-1">
                    {ev.title}
                  </CardTitle>

                  <div className="space-y-1 text-xs text-ink-muted">
                    <div className="flex items-center gap-1.5 font-medium text-ink">
                      <Calendar className="size-3.5 text-peacock-deep" />
                      <span>{dateStr} at {timeStr}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3.5 text-gold-antique" />
                      <span>{ev.duration_minutes} minutes duration</span>
                    </div>
                    {ev.location_info && (
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="size-3.5 text-ink-muted shrink-0" />
                        <span className="truncate">{ev.location_info}</span>
                      </div>
                    )}
                  </div>

                  {ev.description && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted text-pretty pt-1">
                      {ev.description}
                    </p>
                  )}
                </CardHeader>

                <CardFooter className="p-0 mt-5 pt-3 border-t border-sandalwood-border/60">
                  {user ? (
                    <div className="flex w-full items-center gap-1.5">
                      <Button
                        variant={ev.my_rsvp === "going" ? "primary" : "secondary"}
                        size="sm"
                        disabled={rsvpLoading === ev.id}
                        onClick={() => void handleRsvp(ev.id, ev.my_rsvp === "going" ? "not_attending" : "going")}
                        className="flex-1 rounded-xl text-xs font-semibold"
                      >
                        {ev.my_rsvp === "going" ? (
                          <>
                            <Check className="size-3.5 mr-1" />
                            <span>Going</span>
                          </>
                        ) : (
                          <span>RSVP Going</span>
                        )}
                      </Button>

                      <Button
                        variant={ev.my_rsvp === "interested" ? "outline" : "ghost"}
                        size="sm"
                        disabled={rsvpLoading === ev.id}
                        onClick={() => void handleRsvp(ev.id, "interested")}
                        className="rounded-xl text-xs text-ink-muted hover:text-ink px-2.5"
                      >
                        <span>Interested</span>
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-ink-muted italic">Sign in to RSVP</span>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule Event Dialog Form */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent
            title="Schedule a Satsang Gathering"
            description="Create an uplifting spiritual gathering for group japa, Bhagavad Gītā reading, or kirtan fellowship."
          >
            <form onSubmit={(e) => void handleCreateEvent(e)} className="space-y-4">
              <FormField id="event-title" label="Gathering Title" required>
                <Input
                  id="event-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Early Morning Brahma Muhurta Japa Circle"
                  required
                  minLength={3}
                  maxLength={140}
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="event-date" label="Date" required>
                  <Input
                    id="event-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                  />
                </FormField>

                <FormField id="event-time" label="Time" required>
                  <Input
                    id="event-time"
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="event-topic" label="Topic / Focus">
                  <Input
                    id="event-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Srimad Bhagavatam Study"
                  />
                </FormField>

                <FormField id="event-duration" label="Duration (minutes)">
                  <Input
                    id="event-duration"
                    type="number"
                    min={10}
                    max={480}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField id="event-location" label="Location or Platform">
                <Input
                  id="event-location"
                  value={locationInfo}
                  onChange={(e) => setLocationInfo(e.target.value)}
                  placeholder="e.g. Virtual Devotional Room / Temple Sanctum"
                />
              </FormField>

              <FormField id="event-desc" label="Description">
                <Textarea
                  id="event-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details on reading portion, chanting schedule, or meditation guidelines..."
                  rows={3}
                />
              </FormField>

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
                  Schedule Gathering
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
