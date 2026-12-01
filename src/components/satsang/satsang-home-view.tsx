"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Search,
  Filter,
  Plus,
  KeyRound,
  Sparkles,
  Lock,
  Globe,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, Input, Textarea, Select } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { slugifyRoomName } from "@/lib/rooms/validation";
import {
  COMMUNITY_CATEGORIES,
  type CommunityCategory,
  type SatsangDiscussion,
  type SatsangEvent,
  type GroupJapaSession,
  type SatsangResource,
} from "@/lib/satsang/types";
import type { SatsangRoomItem } from "@/lib/satsang/queries";
import { SatsangWelcomeHero } from "@/components/satsang/satsang-welcome-hero";
import { EnhancedRoomCard } from "@/components/satsang/enhanced-room-card";
import { DiscussionsSection } from "@/components/satsang/discussions-section";
import { EventsSection } from "@/components/satsang/events-section";
import { GroupJapaSection } from "@/components/satsang/group-japa-section";
import { ResourcesSection } from "@/components/satsang/resources-section";

export interface SatsangHomeViewProps {
  user: { id: string; email: string | null; displayName: string; avatarUrl?: string | null } | null;
  myRooms: SatsangRoomItem[];
  publicRooms: SatsangRoomItem[];
  featuredRooms: SatsangRoomItem[];
  recentDiscussions: SatsangDiscussion[];
  upcomingEvents: SatsangEvent[];
  groupJapaSessions: GroupJapaSession[];
  recentResources: SatsangResource[];
}

export function SatsangHomeView({
  user,
  myRooms,
  publicRooms,
  featuredRooms,
  recentDiscussions,
  upcomingEvents,
  groupJapaSessions,
  recentResources,
}: SatsangHomeViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<string>("communities");

  // Community filtering state
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = React.useState<string>("all");
  const [selectedVisibility, setSelectedVisibility] = React.useState<string>("all");

  // Create room modal state
  const [showCreateRoom, setShowCreateRoom] = React.useState(false);
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [topic, setTopic] = React.useState("krishna_consciousness");
  const [category, setCategory] = React.useState("general");
  const [language, setLanguage] = React.useState("en");
  const [visibility, setVisibility] = React.useState<"public" | "private">("public");
  const [defaultGoal, setDefaultGoal] = React.useState("16");
  const [isCreatingRoom, setIsCreatingRoom] = React.useState(false);
  const [roomError, setRoomError] = React.useState<string | null>(null);

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = React.useState(false);
  const [inviteToken, setInviteToken] = React.useState("");
  const [isRedeeming, setIsRedeeming] = React.useState(false);
  const [inviteError, setInviteError] = React.useState<string | null>(null);

  // Joining public room state
  const [joiningRoomId, setJoiningRoomId] = React.useState<string | null>(null);

  const filteredPublicRooms = React.useMemo(() => {
    return publicRooms.filter((r) => {
      if (selectedCategory !== "all" && r.category !== selectedCategory) {
        return false;
      }
      if (selectedLanguage !== "all" && r.language !== selectedLanguage) {
        return false;
      }
      if (selectedVisibility !== "all" && r.visibility !== selectedVisibility) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          (r.description && r.description.toLowerCase().includes(q)) ||
          r.topic.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [publicRooms, selectedCategory, selectedLanguage, selectedVisibility, searchQuery]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isCreatingRoom) return;
    setIsCreatingRoom(true);
    setRoomError(null);

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          description: description.trim() || undefined,
          visibility,
          defaultDailyGoal: defaultGoal ? Number.parseInt(defaultGoal, 10) : null,
          topic,
          category,
          language,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.room) {
        throw new Error(json.error ?? "Could not create community room.");
      }
      setShowCreateRoom(false);
      router.push(`/rooms/${json.room.slug}`);
      router.refresh();
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Error creating room.");
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const handleJoinPublicRoom = async (roomId: string, roomSlug: string) => {
    if (!user) {
      router.push("/auth?next=/rooms");
      return;
    }
    if (joiningRoomId) return;
    setJoiningRoomId(roomId);

    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      if (res.ok) {
        router.push(`/rooms/${roomSlug}`);
        router.refresh();
      }
    } finally {
      setJoiningRoomId(null);
    }
  };

  const handleRedeemInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRedeeming) return;
    setIsRedeeming(true);
    setInviteError(null);

    try {
      const res = await fetch("/api/rooms/invitations/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawToken: inviteToken }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Invalid or expired invitation token.");
      }
      setShowInviteModal(false);
      if (json.roomSlug) {
        router.push(`/rooms/${json.roomSlug}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to join room.");
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      {/* Satsang Welcome Header with Artwork & Tagline */}
      <SatsangWelcomeHero
        user={user}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onCreateRoomClick={() => setShowCreateRoom(true)}
        onAskQuestionClick={() => setActiveTab("discussions")}
        onScheduleEventClick={() => setActiveTab("events")}
      />

      {/* Tab 1: Communities & Rooms Discovery */}
      {activeTab === "communities" && (
        <section aria-labelledby="communities-heading" className="space-y-7">
          {/* My Joined Communities Strip (if user has rooms) */}
          {myRooms.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-peacock-deep" />
                  <h2 className="font-serif text-lg font-semibold text-ink">My Spiritual Communities</h2>
                </div>
                <span className="text-xs text-ink-muted">{myRooms.length} joined</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myRooms.map((r) => (
                  <EnhancedRoomCard key={r.id} room={r} isMember={true} />
                ))}
              </div>
            </div>
          )}

          {/* Featured Communities (if any) */}
          {featuredRooms.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-gold-antique" />
                <h2 className="font-serif text-lg font-semibold text-ink">Featured Communities</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {featuredRooms.map((r) => (
                  <EnhancedRoomCard
                    key={r.id}
                    room={r}
                    isMember={myRooms.some((m) => m.id === r.id)}
                    onJoin={handleJoinPublicRoom}
                    isJoining={joiningRoomId === r.id}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Search, Filter & Categories Toolbar */}
          <div className="space-y-3.5 border-t border-sandalwood-border/60 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted" aria-hidden={true} />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rooms by name, topic, or description..."
                  className="pl-9.5 rounded-xl border-sandalwood-border/80 bg-paper text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowInviteModal(true)}
                  className="rounded-xl text-xs font-medium"
                >
                  <KeyRound className="size-3.5 mr-1.5 text-gold-antique" />
                  <span>Enter Private Invite</span>
                </Button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  selectedCategory === "all"
                    ? "bg-peacock-deep text-paper shadow-2xs font-semibold"
                    : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:text-ink"
                }`}
              >
                All Categories
              </button>
              {COMMUNITY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    selectedCategory === cat.id
                      ? "bg-peacock-deep text-paper shadow-2xs font-semibold"
                      : "border border-sandalwood-border/70 bg-paper text-ink-muted hover:text-ink"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Public Communities Directory Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-ink">Explore All Communities</h3>
              <span className="text-xs text-ink-muted">{filteredPublicRooms.length} communities available</span>
            </div>

            {filteredPublicRooms.length === 0 ? (
              <Card surface="linen" className="rounded-2xl p-8 text-center">
                <Users className="mx-auto size-8 text-gold-antique opacity-70 mb-2" />
                <h4 className="font-serif text-lg font-semibold text-ink">No matching communities</h4>
                <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
                  {searchQuery
                    ? "No rooms match your search query. Try another keyword or reset the filter."
                    : "Start your own devotional room for your sangha."}
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPublicRooms.map((r) => (
                  <EnhancedRoomCard
                    key={r.id}
                    room={r}
                    isMember={myRooms.some((m) => m.id === r.id)}
                    onJoin={handleJoinPublicRoom}
                    isJoining={joiningRoomId === r.id}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 2: Spiritual Q&A & Discussions */}
      {activeTab === "discussions" && (
        <DiscussionsSection
          initialDiscussions={recentDiscussions}
          user={user}
          onRefresh={() => router.refresh()}
        />
      )}

      {/* Tab 3: Scheduled Gatherings */}
      {activeTab === "events" && (
        <EventsSection
          initialEvents={upcomingEvents}
          user={user}
          onRefresh={() => router.refresh()}
        />
      )}

      {/* Tab 4: Group Japa */}
      {activeTab === "group-japa" && (
        <GroupJapaSection
          initialSessions={groupJapaSessions}
          user={user}
          onRefresh={() => router.refresh()}
        />
      )}

      {/* Tab 5: Devotional Resources */}
      {activeTab === "resources" && (
        <ResourcesSection
          initialResources={recentResources}
          user={user}
          onRefresh={() => router.refresh()}
        />
      )}

      {/* Create Room Modal Dialog */}
      {showCreateRoom && (
        <Dialog open={showCreateRoom} onOpenChange={setShowCreateRoom}>
          <DialogContent
            title="Create a Satsang Community Room"
            description="Establish a sacred space for your local sangha, study circle, or online japa fellowship."
          >
            <form onSubmit={(e) => void handleCreateRoom(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="room-name" label="Room name" required>
                  <Input
                    id="room-name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!slugEdited) setSlug(slugifyRoomName(e.target.value));
                    }}
                    placeholder="e.g. Vrindavan Morning Sangha"
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </FormField>

                <FormField id="room-slug" label="URL slug" required hint="Lowercase letters and hyphens.">
                  <Input
                    id="room-slug"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                    placeholder="vrindavan-morning-sangha"
                    required
                    minLength={4}
                    maxLength={50}
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="room-category" label="Category">
                  <Select id="room-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {COMMUNITY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="room-visibility" label="Visibility">
                  <Select
                    id="room-visibility"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as any)}
                  >
                    <option value="public">Public (appears in directory)</option>
                    <option value="private">Private (requires invite link)</option>
                  </Select>
                </FormField>
              </div>

              <FormField id="room-desc" label="Description">
                <Textarea
                  id="room-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share the purpose, daily chanting cadence, or guidelines for this room..."
                  rows={3}
                  maxLength={600}
                />
              </FormField>

              {roomError && (
                <div role="alert" className="rounded-xl border border-kumkum/30 bg-kumkum-wash p-3 text-xs text-kumkum">
                  {roomError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="secondary" size="md" onClick={() => setShowCreateRoom(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" loading={isCreatingRoom}>
                  Create Room
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Redeem Private Invite Modal Dialog */}
      {showInviteModal && (
        <Dialog open={showInviteModal} onOpenChange={setShowInviteModal}>
          <DialogContent
            title="Redeem Private Room Invitation"
            description="Paste an invitation code or token link provided by a room admin."
          >
            <form onSubmit={(e) => void handleRedeemInvite(e)} className="space-y-4">
              <FormField id="invite-token" label="Invitation Token or Link" required>
                <Input
                  id="invite-token"
                  value={inviteToken}
                  onChange={(e) => setInviteToken(e.target.value)}
                  placeholder="Paste token or link here..."
                  required
                />
              </FormField>

              {inviteError && (
                <div role="alert" className="rounded-xl border border-kumkum/30 bg-kumkum-wash p-3 text-xs text-kumkum">
                  {inviteError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="secondary" size="md" onClick={() => setShowInviteModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" loading={isRedeeming}>
                  Join Room
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
