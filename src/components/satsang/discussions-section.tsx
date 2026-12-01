"use client";

import * as React from "react";
import {
  MessageSquare,
  Bookmark,
  CheckCircle2,
  Send,
  Flag,
  Search,
  Sparkles,
  HelpCircle,
  Pin,
  Lock,
  ChevronDown,
  ChevronUp,
  UserX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { FormField, Input, Textarea, Select } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  DISCUSSION_TOPICS,
  type DiscussionTopic,
  type SatsangDiscussion,
  type SatsangDiscussionReply,
} from "@/lib/satsang/types";

export interface DiscussionsSectionProps {
  initialDiscussions: SatsangDiscussion[];
  user: { id: string; displayName: string } | null;
  roomId?: string | null;
  onRefresh?: () => void;
}

export function DiscussionsSection({
  initialDiscussions,
  user,
  roomId = null,
  onRefresh,
}: DiscussionsSectionProps) {
  const [discussions, setDiscussions] = React.useState<SatsangDiscussion[]>(initialDiscussions);
  const [selectedTopic, setSelectedTopic] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  // Create discussion state
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newContent, setNewContent] = React.useState("");
  const [newTopic, setNewTopic] = React.useState<DiscussionTopic>("spiritual_questions");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  // Active expanded discussion detail state
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [replies, setReplies] = React.useState<Record<string, SatsangDiscussionReply[]>>({});
  const [loadingReplies, setLoadingReplies] = React.useState<string | null>(null);
  const [newReplyText, setNewReplyText] = React.useState<Record<string, string>>({});
  const [isReplying, setIsReplying] = React.useState<string | null>(null);

  // Report modal state
  const [reportingTarget, setReportingTarget] = React.useState<{ id: string; type: "discussion" | "reply" } | null>(null);
  const [reportReason, setReportReason] = React.useState("inappropriate");
  const [reportDetails, setReportDetails] = React.useState("");
  const [isReporting, setIsReporting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const filteredDiscussions = React.useMemo(() => {
    return discussions.filter((d) => {
      if (selectedTopic !== "all" && d.topic !== selectedTopic) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q);
      }
      return true;
    });
  }, [discussions, selectedTopic, searchQuery]);

  const handleCreateDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setCreateError(null);

    try {
      const res = await fetch("/api/satsang/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          title: newTitle,
          content: newContent,
          topic: newTopic,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to publish discussion.");
      }

      setNewTitle("");
      setNewContent("");
      setIsCreateOpen(false);
      setFeedback("Discussion published for spiritual fellowship.");
      onRefresh?.();

      // Optimistic append
      const createdItem: SatsangDiscussion = {
        id: json.discussion.id,
        room_id: roomId,
        author_id: user.id,
        author_name: user.displayName,
        title: json.discussion.title,
        content: newContent,
        topic: json.discussion.topic,
        reply_count: 0,
        helpful_count: 0,
        is_pinned: false,
        is_locked: false,
        status: "active",
        created_at: json.discussion.created_at,
        updated_at: json.discussion.created_at,
      };
      setDiscussions((prev) => [createdItem, ...prev]);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to post.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleBookmark = async (discussion: SatsangDiscussion) => {
    if (!user) return;
    const targetState = !discussion.is_bookmarked;

    setDiscussions((prev) =>
      prev.map((d) => (d.id === discussion.id ? { ...d, is_bookmarked: targetState } : d))
    );

    try {
      await fetch("/api/satsang/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "discussion",
          itemId: discussion.id,
          bookmarked: targetState,
        }),
      });
    } catch {
      // Revert on network failure
      setDiscussions((prev) =>
        prev.map((d) => (d.id === discussion.id ? { ...d, is_bookmarked: !targetState } : d))
      );
    }
  };

  const handleToggleExpand = async (discussionId: string) => {
    if (expandedId === discussionId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(discussionId);

    if (!replies[discussionId]) {
      setLoadingReplies(discussionId);
      try {
        const res = await fetch(`/api/satsang/discussions/${discussionId}`);
        const json = await res.json();
        if (res.ok && json.replies) {
          setReplies((prev) => ({ ...prev, [discussionId]: json.replies }));
        }
      } catch {
        // ignore
      } finally {
        setLoadingReplies(null);
      }
    }
  };

  const handlePostReply = async (discussionId: string) => {
    const text = newReplyText[discussionId]?.trim();
    if (!text || !user || isReplying) return;
    setIsReplying(discussionId);

    try {
      const res = await fetch(`/api/satsang/discussions/${discussionId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to post reply.");
      }

      setNewReplyText((prev) => ({ ...prev, [discussionId]: "" }));
      setReplies((prev) => ({
        ...prev,
        [discussionId]: [...(prev[discussionId] ?? []), json.reply],
      }));
      setDiscussions((prev) =>
        prev.map((d) => (d.id === discussionId ? { ...d, reply_count: d.reply_count + 1 } : d))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error replying.");
    } finally {
      setIsReplying(null);
    }
  };

  const handleToggleHelpful = async (reply: SatsangDiscussionReply, discussionId: string) => {
    const target = !reply.is_helpful;
    try {
      const res = await fetch("/api/satsang/discussions/helpful", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replyId: reply.id, isHelpful: target }),
      });
      if (res.ok) {
        setReplies((prev) => ({
          ...prev,
          [discussionId]: (prev[discussionId] ?? []).map((r) =>
            r.id === reply.id ? { ...r, is_helpful: target } : r
          ),
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async () => {
    if (!reportingTarget || !user || isReporting) return;
    setIsReporting(true);
    try {
      const res = await fetch("/api/satsang/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: reportingTarget.type,
          targetId: reportingTarget.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (res.ok) {
        setFeedback("Report submitted to community guardians for respectful review.");
        setReportingTarget(null);
        setReportDetails("");
      }
    } catch {
      // ignore
    } finally {
      setIsReporting(false);
    }
  };

  const handleBlockUser = async (targetUserId: string, targetName: string) => {
    if (!user || targetUserId === user.id) return;
    const confirmBlock = window.confirm(
      `Are you sure you wish to block ${targetName}? Their discussions and replies will be hidden from your fellowship view.`
    );
    if (!confirmBlock) return;

    try {
      const res = await fetch("/api/satsang/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, action: "block" }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error ?? "Could not block devotee.");
      }

      setDiscussions((prev) => prev.filter((d) => d.author_id !== targetUserId));
      setReplies((prev) => {
        const updated: Record<string, SatsangDiscussionReply[]> = {};
        for (const [discId, replyList] of Object.entries(prev)) {
          updated[discId] = replyList.filter((r) => r.author_id !== targetUserId);
        }
        return updated;
      });
      setFeedback(`Devotee ${targetName} has been blocked. Their content is now hidden from your fellowship view.`);
      onRefresh?.();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Error blocking devotee.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Topic Filters Bar */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted" aria-hidden={true} />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search spiritual questions or realizations..."
            className="pl-9.5 rounded-xl border-sandalwood-border/80 bg-paper text-xs"
          />
        </div>

        {user && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="rounded-xl shadow-xs font-semibold shrink-0"
          >
            <Sparkles className="size-3.5 mr-1.5 text-gold-antique" aria-hidden={true} />
            <span>Ask Question / Share Realization</span>
          </Button>
        )}
      </div>

      {/* Topic Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedTopic("all")}
          className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
            selectedTopic === "all"
              ? "bg-peacock-deep text-paper shadow-2xs font-semibold"
              : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:text-ink"
          }`}
        >
          All Topics
        </button>
        {DISCUSSION_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => setSelectedTopic(topic.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
              selectedTopic === topic.id
                ? "bg-peacock-deep text-paper shadow-2xs font-semibold"
                : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:text-ink"
            }`}
          >
            {topic.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div role="status" className="rounded-xl border border-peacock-green/25 bg-tulsi-wash p-3.5 text-xs text-peacock-ink">
          {feedback}
        </div>
      )}

      {/* Discussions List */}
      {filteredDiscussions.length === 0 ? (
        <Card surface="linen" className="rounded-2xl p-8 text-center">
          <HelpCircle className="mx-auto size-8 text-gold-antique opacity-70 mb-2" />
          <h3 className="font-serif text-lg font-semibold text-ink">No spiritual discussions found</h3>
          <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
            {searchQuery
              ? "No discussions match your search. Try another topic or search query."
              : "Be the first to share an inspiring realization or ask a sincere question on devotional practice."}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredDiscussions.map((d) => {
            const isExpanded = expandedId === d.id;
            const currentReplies = replies[d.id] ?? [];

            return (
              <Card
                key={d.id}
                surface="elevated"
                className="rounded-[20px] border border-sandalwood-border/80 bg-paper p-5 transition-shadow hover:shadow-sacred-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className="font-semibold text-ink">{d.author_name}</span>
                      <span>·</span>
                      <span>{new Date(d.created_at).toLocaleDateString()}</span>
                      <Badge variant="neutral" className="text-[10px] capitalize bg-linen/90 border-sandalwood-border/70">
                        {d.topic.replace(/_/g, " ")}
                      </Badge>
                      {d.is_pinned && (
                        <Badge variant="gold" className="gap-1 text-[10px]">
                          <Pin className="size-2.5" /> Pinned
                        </Badge>
                      )}
                      {d.is_locked && (
                        <Badge variant="neutral" className="gap-1 text-[10px]">
                          <Lock className="size-2.5" /> Closed
                        </Badge>
                      )}
                    </div>

                    <h3 className="font-serif text-lg font-semibold text-ink pt-1 text-balance">
                      {d.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleBookmark(d)}
                      title={d.is_bookmarked ? "Remove bookmark" : "Bookmark discussion"}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-gold-ink hover:bg-gold-wash/50 transition-colors"
                    >
                      <Bookmark
                        className={`size-4 ${d.is_bookmarked ? "fill-current text-gold-antique" : ""}`}
                        aria-hidden={true}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportingTarget({ id: d.id, type: "discussion" })}
                      title="Report inappropriate content"
                      className="p-1.5 rounded-lg text-ink-muted hover:text-terracotta hover:bg-terracotta/10 transition-colors"
                    >
                      <Flag className="size-3.5" aria-hidden={true} />
                    </button>

                    {user && user.id !== d.author_id && (
                      <button
                        type="button"
                        onClick={() => void handleBlockUser(d.author_id, d.author_name)}
                        title={`Block ${d.author_name}`}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-terracotta hover:bg-terracotta/10 transition-colors"
                      >
                        <UserX className="size-3.5" aria-hidden={true} />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-ink-muted whitespace-pre-line text-pretty">
                  {d.content}
                </p>

                {/* Footer Strip */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sandalwood-border/50 pt-3">
                  <div className="flex items-center gap-3 text-xs text-ink-muted">
                    <span className="flex items-center gap-1 font-medium">
                      <MessageSquare className="size-3.5 text-peacock-deep" />
                      <span>{d.reply_count} replies</span>
                    </span>
                    {d.helpful_count > 0 && (
                      <span className="flex items-center gap-1 text-gold-ink font-semibold">
                        <CheckCircle2 className="size-3.5" />
                        <span>{d.helpful_count} helpful</span>
                      </span>
                    )}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleExpand(d.id)}
                    className="text-xs text-peacock-deep hover:text-peacock-deep hover:bg-tulsi-wash/60 rounded-xl"
                  >
                    <span>{isExpanded ? "Hide replies" : "View replies & discuss"}</span>
                    {isExpanded ? (
                      <ChevronUp className="size-3.5 ml-1" />
                    ) : (
                      <ChevronDown className="size-3.5 ml-1" />
                    )}
                  </Button>
                </div>

                {/* Expandable Replies Section */}
                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-sandalwood-border/60 pt-4">
                    {loadingReplies === d.id ? (
                      <p className="text-xs text-ink-muted animate-pulse">Loading spiritual replies...</p>
                    ) : currentReplies.length === 0 ? (
                      <p className="text-xs text-ink-muted italic">
                        No replies yet. Share thoughtful reflections to support this devotee.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {currentReplies.map((r) => (
                          <div
                            key={r.id}
                            className={`rounded-xl border p-3.5 text-xs transition-colors ${
                              r.is_helpful
                                ? "border-gold-border/80 bg-gold-wash/50"
                                : "border-sandalwood-border/60 bg-linen/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-ink">{r.author_name}</span>
                              <div className="flex items-center gap-1.5">
                                {r.is_helpful && (
                                  <Badge variant="gold" className="text-[10px] gap-1 shadow-2xs">
                                    <CheckCircle2 className="size-3" /> Helpful Answer
                                  </Badge>
                                )}
                                {user && d.author_id === user.id && r.author_id !== user.id && (
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleHelpful(r, d.id)}
                                    className="text-[10px] font-semibold text-gold-ink hover:underline"
                                  >
                                    {r.is_helpful ? "Unmark" : "Mark helpful"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setReportingTarget({ id: r.id, type: "reply" })}
                                  className="text-ink-muted hover:text-terracotta p-1"
                                  title="Report reply"
                                >
                                  <Flag className="size-2.5" />
                                </button>
                                {user && user.id !== r.author_id && (
                                  <button
                                    type="button"
                                    onClick={() => void handleBlockUser(r.author_id, r.author_name)}
                                    className="text-ink-muted hover:text-terracotta p-1"
                                    title={`Block ${r.author_name}`}
                                  >
                                    <UserX className="size-2.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-xs text-ink-muted leading-relaxed whitespace-pre-line">
                              {r.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Post Reply Input Form */}
                    {user && !d.is_locked ? (
                      <div className="mt-3 flex items-start gap-2">
                        <Textarea
                          value={newReplyText[d.id] ?? ""}
                          onChange={(e) =>
                            setNewReplyText((prev) => ({ ...prev, [d.id]: e.target.value }))
                          }
                          placeholder="Write a supportive, scripture-guided reply..."
                          rows={2}
                          className="text-xs rounded-xl border-sandalwood-border/80 bg-paper"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isReplying === d.id || !newReplyText[d.id]?.trim()}
                          onClick={() => void handlePostReply(d.id)}
                          className="shrink-0 rounded-xl"
                        >
                          <Send className="size-3.5 mr-1" />
                          <span>Reply</span>
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-ink-muted italic">
                        {d.is_locked ? "Discussion is closed to new replies." : "Sign in to reply."}
                      </p>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Discussion Modal Form */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent
            title="Start a Spiritual Discussion"
            description="Inquire with humility or share devotional realizations in respectful spiritual fellowship."
          >
            <form onSubmit={(e) => void handleCreateDiscussion(e)} className="space-y-4">
              <FormField id="disc-topic" label="Topic Category" required>
                <Select
                  id="disc-topic"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value as DiscussionTopic)}
                  required
                >
                  {DISCUSSION_TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} — {t.description}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="disc-title" label="Question or Realization Title" required>
                <Input
                  id="disc-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Overcoming wandering thoughts during morning Brahma Muhurta Japa"
                  required
                  minLength={3}
                  maxLength={160}
                />
              </FormField>

              <FormField id="disc-content" label="Description & Thoughts" required>
                <Textarea
                  id="disc-content"
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Elaborate your question, scriptural reference, or practical experience..."
                  rows={5}
                  required
                  minLength={5}
                  maxLength={5000}
                />
              </FormField>

              {createError && (
                <div role="alert" className="rounded-xl border border-kumkum/30 bg-kumkum-wash p-3 text-xs text-kumkum">
                  {createError}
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
                  <span>Publish Discussion</span>
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Report Modal */}
      {reportingTarget && (
        <Dialog open={Boolean(reportingTarget)} onOpenChange={() => setReportingTarget(null)}>
          <DialogContent
            title="Report to Community Guardians"
            description="Help keep Satsang a serene, uplifting Vaishnava sanctuary free from spam, commercial noise, or hostility."
          >
            <div className="space-y-4">
              <FormField id="report-reason" label="Reason" required>
                <Select
                  id="report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                >
                  <option value="inappropriate">Inappropriate or unspiritual tone</option>
                  <option value="spam">Spam or commercial promotion</option>
                  <option value="harassment">Harassment or disrespect</option>
                  <option value="misleading">Misleading or speculative philosophy</option>
                </Select>
              </FormField>

              <FormField id="report-details" label="Additional Details (optional)">
                <Textarea
                  id="report-details"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Provide any context to assist moderators..."
                  rows={3}
                />
              </FormField>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setReportingTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="md"
                  loading={isReporting}
                  onClick={() => void handleSubmitReport()}
                >
                  Submit Report
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
