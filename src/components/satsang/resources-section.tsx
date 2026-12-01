"use client";

import * as React from "react";
import {
  BookOpen,
  ExternalLink,
  Plus,
  Bookmark,
  FileText,
  Music,
  Headphones,
  Scroll,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { FormField, Input, Textarea, Select } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { SatsangResource } from "@/lib/satsang/types";

export interface ResourcesSectionProps {
  initialResources: SatsangResource[];
  user: { id: string; displayName: string } | null;
  roomId?: string | null;
  onRefresh?: () => void;
}

export function ResourcesSection({
  initialResources,
  user,
  roomId = null,
  onRefresh,
}: ResourcesSectionProps) {
  const [resources, setResources] = React.useState<SatsangResource[]>(initialResources);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [topic, setTopic] = React.useState("Bhakti Philosophy");
  const [resourceType, setResourceType] = React.useState<
    "reflection" | "study_notes" | "kirtan_reference" | "lecture_summary" | "article"
  >("reflection");
  const [externalUrl, setExternalUrl] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const handleShareResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/satsang/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          title,
          description,
          topic,
          resourceType,
          externalUrl: externalUrl.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Could not share resource.");
      }

      setTitle("");
      setDescription("");
      setExternalUrl("");
      setIsCreateOpen(false);
      setFeedback("Devotional resource shared with the community.");
      onRefresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error submitting resource.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleBookmark = async (resItem: SatsangResource) => {
    if (!user) return;
    const targetState = !resItem.is_bookmarked;

    setResources((prev) =>
      prev.map((r) => (r.id === resItem.id ? { ...r, is_bookmarked: targetState } : r))
    );

    try {
      await fetch("/api/satsang/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "resource",
          itemId: resItem.id,
          bookmarked: targetState,
        }),
      });
    } catch {
      onRefresh?.();
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "kirtan_reference":
        return <Music className="size-4 text-peacock-deep" />;
      case "lecture_summary":
        return <Headphones className="size-4 text-gold-antique" />;
      case "study_notes":
        return <Scroll className="size-4 text-peacock-deep" />;
      default:
        return <FileText className="size-4 text-gold-antique" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">Devotional Resources &amp; Reflections</h2>
          <p className="text-xs text-ink-muted">
            Study notes, verified scriptural references, kirtan verses, and devotee realizations.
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
            <span>Share Resource</span>
          </Button>
        )}
      </div>

      {feedback && (
        <div role="status" className="rounded-xl border border-peacock-green/25 bg-tulsi-wash p-3.5 text-xs text-peacock-ink">
          {feedback}
        </div>
      )}

      {resources.length === 0 ? (
        <Card surface="linen" className="rounded-2xl p-8 text-center">
          <BookOpen className="mx-auto size-8 text-gold-antique opacity-70 mb-2" />
          <h3 className="font-serif text-lg font-semibold text-ink">No resources shared yet</h3>
          <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
            Be the first to share helpful study notes, bhajan transliterations, or authorized lecture summaries.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((r) => (
            <Card
              key={r.id}
              surface="elevated"
              className="flex flex-col justify-between rounded-[20px] border border-sandalwood-border/80 bg-paper p-5 transition-shadow hover:shadow-sacred-xs"
            >
              <CardHeader className="p-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral" className="text-[10px] capitalize bg-linen/90 border-sandalwood-border/70 flex items-center gap-1">
                    {getIcon(r.resource_type)}
                    <span>{r.resource_type.replace(/_/g, " ")}</span>
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-ink-muted">{r.topic}</span>
                    {user && (
                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(r)}
                        title={r.is_bookmarked ? "Remove bookmark" : "Save resource"}
                        className="p-1 rounded-md text-ink-muted hover:text-gold-ink hover:bg-gold-wash/50 transition-colors"
                      >
                        <Bookmark
                          className={`size-3.5 ${r.is_bookmarked ? "fill-current text-gold-antique" : ""}`}
                          aria-hidden={true}
                        />
                      </button>
                    )}
                  </div>
                </div>

                <CardTitle className="font-serif text-lg font-semibold text-ink line-clamp-1 pt-1">
                  {r.title}
                </CardTitle>

                <p className="text-xs text-ink-muted">
                  Contributed by <span className="font-medium text-ink">{r.contributor_name}</span>
                </p>

                <p className="line-clamp-3 text-xs leading-relaxed text-ink-muted text-pretty pt-1 whitespace-pre-line">
                  {r.description}
                </p>
              </CardHeader>

              <CardFooter className="p-0 mt-5 pt-3 border-t border-sandalwood-border/60">
                {r.external_url ? (
                  <a
                    href={r.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs font-semibold text-peacock-deep hover:underline"
                  >
                    <span>Open External Resource</span>
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted italic">Spiritual reflection</span>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Share Resource Dialog */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent
            title="Share a Devotional Resource"
            description="Share study summaries, kirtan verses, or uplifting authorized resources with devotees."
          >
            <form onSubmit={(e) => void handleShareResource(e)} className="space-y-4">
              <FormField id="res-type" label="Resource Type" required>
                <Select
                  id="res-type"
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as any)}
                  required
                >
                  <option value="reflection">Devotional Reflection</option>
                  <option value="study_notes">Gita / Srimad Bhagavatam Study Notes</option>
                  <option value="kirtan_reference">Bhajan &amp; Kirtan Verses</option>
                  <option value="lecture_summary">Vaishnava Lecture Summary</option>
                  <option value="article">Spiritual Article</option>
                </Select>
              </FormField>

              <FormField id="res-title" label="Title" required>
                <Input
                  id="res-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Overview of Bhagavad Gita Chapter 2 Sankhya Yoga"
                  required
                  minLength={3}
                  maxLength={160}
                />
              </FormField>

              <FormField id="res-desc" label="Summary & Description" required>
                <Textarea
                  id="res-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide key insights, sloka citations, and philosophical reflections..."
                  rows={4}
                  required
                  minLength={5}
                  maxLength={3000}
                />
              </FormField>

              <FormField id="res-url" label="Verified External URL (optional)">
                <Input
                  id="res-url"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://vedabase.io/..."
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
                  Share Resource
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
