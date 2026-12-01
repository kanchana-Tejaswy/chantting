import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asUser,
  createBootstrappedDb,
  seedTestUser,
  type TestDb,
} from "../db/helpers/pglite-bootstrap";
import {
  createDiscussionInputSchema,
  createReplyInputSchema,
  createEventInputSchema,
  rsvpEventInputSchema,
  createGroupJapaInputSchema,
  joinGroupJapaInputSchema,
  createResourceInputSchema,
  createReportInputSchema,
  blockUserInputSchema,
} from "@/lib/satsang/validation";

const DEVOTEE_A = "51515151-5151-4151-8151-515151515151";
const DEVOTEE_B = "62626262-6262-4262-8262-626262626262";
const DEVOTEE_C = "73737373-7373-4373-8373-737373737373";

describe("SMARAN Satsang 2.0 Devotional Community Platform", () => {
  let testDb: TestDb;

  beforeAll(async () => {
    testDb = await createBootstrappedDb();
    await seedTestUser(testDb.db, {
      id: DEVOTEE_A,
      email: "devotee_a@example.org",
      name: "Radha-Govinda Das",
      timezone: "Asia/Kolkata",
    });
    await seedTestUser(testDb.db, {
      id: DEVOTEE_B,
      email: "devotee_b@example.org",
      name: "Gauranga Dasa",
      timezone: "UTC",
    });
    await seedTestUser(testDb.db, {
      id: DEVOTEE_C,
      email: "devotee_c@example.org",
      name: "Tulasidasa",
      timezone: "America/New_York",
    });
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  it("1. creates enhanced room with topic, category, language, and verifies owner auto-enrollment", async () => {
    const roomId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string; topic: string; category: string }>(
        `INSERT INTO public.rooms (slug, name, description, visibility, owner_id, topic, category, language)
         VALUES ('vrindavan-morning-japa', 'Vrindavan Morning Japa Circle', 'Brahma Muhurta chanting sangha', 'public', $1, 'nama_japa', 'nama_japa', 'en')
         RETURNING id, topic, category;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    expect(roomId).toBeTruthy();

    // Verify owner membership automatically created by trigger
    const memCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ role: string }>(
        `SELECT role FROM public.room_memberships WHERE room_id = $1 AND user_id = $2;`,
        [roomId, DEVOTEE_A]
      );
    });
    expect(memCheck.rows).toHaveLength(1);
    expect(memCheck.rows[0]!.role).toBe("owner");
  });

  it("2. allows devotees to publish spiritual discussions and threaded replies with automatic reply counts", async () => {
    // Devotee A creates discussion
    const discId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussions (author_id, title, content, topic)
         VALUES ($1, 'Maintaining attentiveness during Japa', 'How do senior devotees deal with mind wandering?', 'spiritual_questions')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    expect(discId).toBeTruthy();

    // Devotee B posts a thoughtful reply
    const replyId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussion_replies (discussion_id, author_id, content)
         VALUES ($1, $2, 'Chant aloud softly so the ear hears every syllable: Hare Krishna...')
         RETURNING id;`,
        [discId, DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });
    expect(replyId).toBeTruthy();

    // Verify reply count trigger incremented
    const discCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ reply_count: number }>(
        `SELECT reply_count FROM public.satsang_discussions WHERE id = $1;`,
        [discId]
      );
    });
    expect(discCheck.rows[0]!.reply_count).toBe(1);

    // Discussion author marks reply as helpful via dedicated secure RPC
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `SELECT public.toggle_discussion_reply_helpful($1, TRUE);`,
        [replyId]
      );
    });

    const replyCheck = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query<{ is_helpful: boolean }>(
        `SELECT is_helpful FROM public.satsang_discussion_replies WHERE id = $1;`,
        [replyId]
      );
    });
    expect(replyCheck.rows[0]!.is_helpful).toBe(true);
  });

  it("3. supports saving/bookmarking discussions without duplicates", async () => {
    const discId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussions (author_id, title, content, topic)
         VALUES ($1, 'Glories of the Holy Name in Caitanya Bhagavata', 'Chapter excerpts on Harinama...', 'bhakti_philosophy')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Devotee C bookmarks it
    await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      await tx.query(
        `INSERT INTO public.satsang_bookmarks (user_id, item_type, item_id)
         VALUES ($1, 'discussion', $2);`,
        [DEVOTEE_C, discId]
      );
    });

    const bookmarks = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      return await tx.query<{ item_id: string }>(
        `SELECT item_id FROM public.satsang_bookmarks WHERE user_id = $1;`,
        [DEVOTEE_C]
      );
    });
    expect(bookmarks.rows).toHaveLength(1);
    expect(bookmarks.rows[0]!.item_id).toBe(discId);
  });

  it("4. schedules Satsang events and handles RSVPs with automatic participant counting", async () => {
    const eventId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_events (host_id, title, topic, event_date, duration_minutes, location_info)
         VALUES ($1, 'Kartik Deep Daan & Kirtan', 'Kirtan & Prayer', now() + INTERVAL '2 days', 90, 'Virtual Sanctum')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Devotee B and C RSVP as 'going'
    await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      await tx.query(
        `INSERT INTO public.satsang_event_rsvps (event_id, user_id, status)
         VALUES ($1, $2, 'going');`,
        [eventId, DEVOTEE_B]
      );
    });
    await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      await tx.query(
        `INSERT INTO public.satsang_event_rsvps (event_id, user_id, status)
         VALUES ($1, $2, 'going');`,
        [eventId, DEVOTEE_C]
      );
    });

    // Verify participant count is 2
    const evCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ participant_count: number }>(
        `SELECT participant_count FROM public.satsang_events WHERE id = $1;`,
        [eventId]
      );
    });
    expect(evCheck.rows[0]!.participant_count).toBe(2);

    // Devotee C changes RSVP to 'not_attending'
    await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      await tx.query(
        `UPDATE public.satsang_event_rsvps SET status = 'not_attending' WHERE event_id = $1 AND user_id = $2;`,
        [eventId, DEVOTEE_C]
      );
    });

    const evCheck2 = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ participant_count: number }>(
        `SELECT participant_count FROM public.satsang_events WHERE id = $1;`,
        [eventId]
      );
    });
    expect(evCheck2.rows[0]!.participant_count).toBe(1);
  });

  it("5. coordinates Group Japa gatherings with strict privacy of personal chanting records", async () => {
    const sessionId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.group_japa_sessions (creator_id, title, intention, scheduled_start, duration_minutes, target_round_aspiration)
         VALUES ($1, 'Universal Peace Harinama Japa', 'Prayers for spiritual protection & universal welfare', now() + INTERVAL '1 day', 45, 4)
         RETURNING id;`,
        [DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });

    // Devotee A joins the gathering
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `INSERT INTO public.group_japa_participants (session_id, user_id, status)
         VALUES ($1, $2, 'active');`,
        [sessionId, DEVOTEE_A]
      );
    });

    const sessionCheck = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query<{ participant_count: number }>(
        `SELECT participant_count FROM public.group_japa_sessions WHERE id = $1;`,
        [sessionId]
      );
    });
    expect(sessionCheck.rows[0]!.participant_count).toBe(1);

    // Ensure NO private round details or ledger balances are stored in group japa tables
    const colCheck = await testDb.db.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'group_japa_participants';`
    );
    const colNames = colCheck.rows.map((c) => c.column_name);
    expect(colNames).not.toContain("completed_rounds");
    expect(colNames).not.toContain("raw_names");
  });

  it("6. validates devotional resource sharing with verified links", async () => {
    const resId = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_resources (contributor_id, title, description, topic, resource_type, external_url)
         VALUES ($1, 'Shikshashtakam Verses Transliteration', 'Word-for-word Sanskrit and Bengali translations', 'kirtan_and_bhajan', 'kirtan_reference', 'https://vedabase.io/en/library/cc/antya/20/')
         RETURNING id;`,
        [DEVOTEE_C]
      );
      return res.rows[0]!.id;
    });

    expect(resId).toBeTruthy();

    const fetchRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ title: string; external_url: string }>(
        `SELECT title, external_url FROM public.satsang_resources WHERE id = $1;`,
        [resId]
      );
    });
    expect(fetchRes.rows[0]!.title).toContain("Shikshashtakam");
    expect(fetchRes.rows[0]!.external_url).toContain("vedabase.io");
  });

  it("7. records community moderation reports and user blocking", async () => {
    // Devotee A reports inappropriate content
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `INSERT INTO public.satsang_reports (reporter_id, target_type, target_id, reason, details)
         VALUES ($1, 'discussion', 'test-item-001', 'Commercial advertising', 'Promoting commercial products in sacred discussion');`,
        [DEVOTEE_A]
      );
    });

    const reportCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ reason: string; status: string }>(
        `SELECT reason, status FROM public.satsang_reports WHERE reporter_id = $1;`,
        [DEVOTEE_A]
      );
    });
    expect(reportCheck.rows[0]!.reason).toBe("Commercial advertising");
    expect(reportCheck.rows[0]!.status).toBe("pending");

    // Devotee A blocks Devotee B
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `INSERT INTO public.user_blocks (blocker_id, blocked_id)
         VALUES ($1, $2);`,
        [DEVOTEE_A, DEVOTEE_B]
      );
    });

    const blockCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ blocked_id: string }>(
        `SELECT blocked_id FROM public.user_blocks WHERE blocker_id = $1;`,
        [DEVOTEE_A]
      );
    });
    expect(blockCheck.rows).toHaveLength(1);
    expect(blockCheck.rows[0]!.blocked_id).toBe(DEVOTEE_B);
  });

  it("8. validates Satsang 2.0 Zod input schemas with edge cases", () => {
    const validDiscussion = createDiscussionInputSchema.safeParse({
      title: "How to cultivate pure taste for the Holy Name?",
      content: "Sharing guidance from Srila Rupa Goswami's Upadesamrita...",
      topic: "bhakti_philosophy",
    });
    expect(validDiscussion.success).toBe(true);

    const invalidShortDiscussion = createDiscussionInputSchema.safeParse({
      title: "Hi",
      content: "Short",
      topic: "general",
    });
    expect(invalidShortDiscussion.success).toBe(false);

    const validReply = createReplyInputSchema.safeParse({
      discussionId: "11111111-1111-4111-8111-111111111111",
      content: "Chant with humility and prayerful heart.",
    });
    expect(validReply.success).toBe(true);

    const validEvent = createEventInputSchema.safeParse({
      title: "Morning Japa Sangha",
      eventDate: new Date(Date.now() + 86400000).toISOString(),
      durationMinutes: 60,
    });
    expect(validEvent.success).toBe(true);

    const validGroupJapa = createGroupJapaInputSchema.safeParse({
      title: "Kartik 16-Round Chanting",
      scheduledStart: new Date(Date.now() + 86400000).toISOString(),
      durationMinutes: 45,
      targetRoundAspiration: 4,
    });
    expect(validGroupJapa.success).toBe(true);

    const validReport = createReportInputSchema.safeParse({
      targetType: "discussion",
      targetId: "disc-uuid-001",
      reason: "Hostile tone",
    });
    expect(validReport.success).toBe(true);
  });
});
