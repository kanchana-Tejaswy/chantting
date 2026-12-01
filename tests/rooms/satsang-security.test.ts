import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asUser,
  createBootstrappedDb,
  seedTestUser,
  type TestDb,
} from "../db/helpers/pglite-bootstrap";
import {
  enforceApiRateLimit,
  extractClientIp,
  resetRateLimitStore,
} from "@/lib/security/rate-limit";

const DEVOTEE_A = "11111111-1111-4111-8111-111111111111"; // Room 1 Owner / Discussion Author / Blocker
const DEVOTEE_B = "22222222-2222-4222-8222-222222222222"; // Regular Member / Replier / Blocked
const DEVOTEE_C = "33333333-3333-4333-8333-333333333333"; // Third Party / Non-member / Room 2 Owner

describe("SMARAN Satsang 2.0 Security Remediation 3.0 Verification Suite", () => {
  let testDb: TestDb;
  let globalDiscId: string;
  let replyId: string;
  let privateRoomId: string;
  let privateRoom2Id: string;
  let privateEventId: string;
  let privateJapaId: string;
  let publicRoomId: string;
  let publicEventId: string;
  let publicJapaId: string;
  let reportId: string;
  let room1DiscId: string;

  beforeAll(async () => {
    testDb = await createBootstrappedDb();

    await seedTestUser(testDb.db, {
      id: DEVOTEE_A,
      email: "devotee_a@smaran.org",
      name: "Advaita Acarya",
      timezone: "Asia/Kolkata",
    });
    await seedTestUser(testDb.db, {
      id: DEVOTEE_B,
      email: "devotee_b@smaran.org",
      name: "Haridasa Thakura",
      timezone: "UTC",
    });
    await seedTestUser(testDb.db, {
      id: DEVOTEE_C,
      email: "devotee_c@smaran.org",
      name: "Gadadhara Pandita",
      timezone: "America/New_York",
    });
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  // --------------------------------------------------------------------------
  // TEST 1: Authenticated user sets old helpful GUC to true and attempts direct helpful modification
  // --------------------------------------------------------------------------
  it("1. blocks direct is_helpful modification even when user sets old helpful GUC to true", async () => {
    // Devotee A creates discussion
    globalDiscId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussions (author_id, title, content, topic)
         VALUES ($1, 'Meditation on Sri Radha Kunda', 'How to develop sincere attachment to Radha-Dasyam?', 'bhakti_philosophy')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Devotee B posts a reply
    replyId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussion_replies (discussion_id, author_id, content)
         VALUES ($1, $2, 'By sincere chanting in humble mood of service without offenses.')
         RETURNING id;`,
        [globalDiscId, DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });

    // Devotee B sets old internal GUC and attempts direct SQL update to is_helpful
    await expect(
      asUser(testDb.db, DEVOTEE_B, async (tx) => {
        await tx.query(`SELECT set_config('satsang.internal_helpful_call', 'true', true);`);
        return await tx.query(
          `UPDATE public.satsang_discussion_replies SET is_helpful = TRUE WHERE id = $1;`,
          [replyId]
        );
      })
    ).rejects.toThrow(/permission denied/);

    // Devotee B also cannot call RPC to mark own reply helpful
    await expect(
      asUser(testDb.db, DEVOTEE_B, async (tx) => {
        return await tx.query(
          `SELECT public.toggle_discussion_reply_helpful($1, TRUE);`,
          [replyId]
        );
      })
    ).rejects.toThrow(/Only the discussion author or room admin/);
  });

  // --------------------------------------------------------------------------
  // TEST 2: Authenticated user sets old count GUC to true and attempts count manipulation
  // --------------------------------------------------------------------------
  it("2. blocks reply_count and helpful_count manipulation even when user sets old count GUC to true", async () => {
    // Devotee A attempts to forge reply_count by setting GUC flag
    await expect(
      asUser(testDb.db, DEVOTEE_A, async (tx) => {
        await tx.query(`SELECT set_config('satsang.internal_count_call', 'true', true);`);
        return await tx.query(
          `UPDATE public.satsang_discussions SET reply_count = 9999 WHERE id = $1;`,
          [globalDiscId]
        );
      })
    ).rejects.toThrow(/permission denied/);

    // Devotee A attempts to forge helpful_count
    await expect(
      asUser(testDb.db, DEVOTEE_A, async (tx) => {
        await tx.query(`SELECT set_config('satsang.internal_helpful_call', 'true', true);`);
        return await tx.query(
          `UPDATE public.satsang_discussions SET helpful_count = 9999 WHERE id = $1;`,
          [globalDiscId]
        );
      })
    ).rejects.toThrow(/permission denied/);
  });

  // --------------------------------------------------------------------------
  // TEST 3: Ordinary user cannot pin or lock a discussion
  // --------------------------------------------------------------------------
  it("3. prevents ordinary users from pinning or locking discussions directly or via RPC", async () => {
    // Devotee A (not a room admin on global discussion) attempts direct SQL update
    await expect(
      asUser(testDb.db, DEVOTEE_A, async (tx) => {
        return await tx.query(
          `UPDATE public.satsang_discussions SET is_pinned = TRUE WHERE id = $1;`,
          [globalDiscId]
        );
      })
    ).rejects.toThrow(/permission denied/);

    await expect(
      asUser(testDb.db, DEVOTEE_A, async (tx) => {
        return await tx.query(
          `UPDATE public.satsang_discussions SET is_locked = TRUE WHERE id = $1;`,
          [globalDiscId]
        );
      })
    ).rejects.toThrow(/permission denied/);

    // Devotee B attempts RPC moderate call on global discussion without platform admin privileges
    await expect(
      asUser(testDb.db, DEVOTEE_B, async (tx) => {
        return await tx.query(
          `SELECT public.moderate_satsang_discussion($1, TRUE, NULL, NULL);`,
          [globalDiscId]
        );
      })
    ).rejects.toThrow(/Only room administrators can moderate/);
  });

  // --------------------------------------------------------------------------
  // TEST 4: Trusted helpful-answer RPC continues working
  // --------------------------------------------------------------------------
  it("4. allows legitimate discussion author to designate helpful answers via trusted RPC", async () => {
    const helpfulRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ toggle_discussion_reply_helpful: { is_helpful: boolean; helpful_count: number } }>(
        `SELECT public.toggle_discussion_reply_helpful($1, TRUE);`,
        [replyId]
      );
    });
    expect(helpfulRes.rows[0]!.toggle_discussion_reply_helpful.is_helpful).toBe(true);
    expect(helpfulRes.rows[0]!.toggle_discussion_reply_helpful.helpful_count).toBe(1);

    // Verify discussion helpful_count reflects update in DB
    const discCheck = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ helpful_count: number }>(
        `SELECT helpful_count FROM public.satsang_discussions WHERE id = $1;`,
        [globalDiscId]
      );
    });
    expect(discCheck.rows[0]!.helpful_count).toBe(1);
  });

  // --------------------------------------------------------------------------
  // TEST 5: Reply count trigger continues working
  // --------------------------------------------------------------------------
  it("5. automatically synchronizes reply count via trigger upon INSERT and DELETE", async () => {
    // Initial count is 1 (from Test 1)
    const check1 = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ reply_count: number }>(
        `SELECT reply_count FROM public.satsang_discussions WHERE id = $1;`,
        [globalDiscId]
      );
    });
    expect(check1.rows[0]!.reply_count).toBe(1);

    // Insert another reply
    const reply2Id = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussion_replies (discussion_id, author_id, content)
         VALUES ($1, $2, 'Another humble reflection on Hari-katha.')
         RETURNING id;`,
        [globalDiscId, DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });

    const check2 = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ reply_count: number }>(
        `SELECT reply_count FROM public.satsang_discussions WHERE id = $1;`,
        [globalDiscId]
      );
    });
    expect(check2.rows[0]!.reply_count).toBe(2);

    // Delete the second reply
    await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      await tx.query(`DELETE FROM public.satsang_discussion_replies WHERE id = $1;`, [reply2Id]);
    });

    const check3 = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ reply_count: number }>(
        `SELECT reply_count FROM public.satsang_discussions WHERE id = $1;`,
        [globalDiscId]
      );
    });
    expect(check3.rows[0]!.reply_count).toBe(1);
  });

  // --------------------------------------------------------------------------
  // TEST 6: Discussion author cannot edit another user's reply
  // --------------------------------------------------------------------------
  it("6. prevents discussion author from modifying another devotee's reply content", async () => {
    const updateResult = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query(
        `UPDATE public.satsang_discussion_replies
         SET content = 'TAMPERED: Altered by discussion author'
         WHERE id = $1;`,
        [replyId]
      );
    });

    // Devotee A is not reply author, RLS satsang_replies_update limits update to 0 rows
    expect(updateResult.affectedRows).toBe(0);

    const checkRes = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query<{ content: string }>(
        `SELECT content FROM public.satsang_discussion_replies WHERE id = $1;`,
        [replyId]
      );
    });
    expect(checkRes.rows[0]!.content).toBe(
      "By sincere chanting in humble mood of service without offenses."
    );
  });

  // --------------------------------------------------------------------------
  // TEST 7: Room moderator can review reports in their room
  // --------------------------------------------------------------------------
  it("7. allows authorized room moderator to review and update report status with audit info", async () => {
    // Devotee A creates private Room 1
    privateRoomId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.rooms (slug, name, visibility, owner_id, topic, category)
         VALUES ('radha-kunda-sevaks', 'Radha Kunda Sevaks', 'private', $1, 'nama_japa', 'nama_japa')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Add Devotee B as a member in Room 1
    await testDb.db.query(
      `INSERT INTO public.room_memberships (room_id, user_id, role) VALUES ($1, $2, 'member');`,
      [privateRoomId, DEVOTEE_B]
    );

    // Devotee B creates a discussion in Room 1
    room1DiscId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussions (room_id, author_id, title, content, topic)
         VALUES ($1, $2, 'Question on Offenses', 'Can offences be eliminated by holy name?', 'bhakti_philosophy')
         RETURNING id;`,
        [privateRoomId, DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });

    // Devotee B files a report on this discussion
    reportId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_reports (reporter_id, target_type, target_id, reason, details)
         VALUES ($1, 'discussion', $2, 'Philosophical check', 'Please check scriptural alignment.')
         RETURNING id;`,
        [DEVOTEE_B, room1DiscId]
      );
      return res.rows[0]!.id;
    });

    // Devotee A (Owner/Admin of Room 1) can view the report
    const viewRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query(`SELECT * FROM public.satsang_reports WHERE id = $1;`, [reportId]);
    });
    expect(viewRes.rows).toHaveLength(1);

    // Devotee A updates report status to 'reviewed' with action notes
    const updateRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{
        status: string;
        reviewed_by: string;
        reviewed_at: string;
        action_notes: string;
      }>(
        `UPDATE public.satsang_reports
         SET status = 'reviewed', action_notes = 'Reviewed by Advaita Acarya - aligned with shastra.'
         WHERE id = $1
         RETURNING status, reviewed_by, reviewed_at, action_notes;`,
        [reportId]
      );
    });
    expect(updateRes.rows[0]!.status).toBe("reviewed");
    expect(updateRes.rows[0]!.reviewed_by).toBe(DEVOTEE_A);
    expect(updateRes.rows[0]!.reviewed_at).toBeTruthy();
    expect(updateRes.rows[0]!.action_notes).toBe(
      "Reviewed by Advaita Acarya - aligned with shastra."
    );
  });

  // --------------------------------------------------------------------------
  // TEST 8: Non-moderator cannot update report status
  // --------------------------------------------------------------------------
  it("8. prevents ordinary devotees from updating report status", async () => {
    // Devotee B (ordinary member, reporter) attempts to update status to 'dismissed'
    const updateRes = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query(
        `UPDATE public.satsang_reports SET status = 'dismissed' WHERE id = $1;`,
        [reportId]
      );
    });
    // Under RLS satsang_reports_update_moderator, Devotee B has no moderation rights
    expect(updateRes.affectedRows).toBe(0);

    // Verify report status is still 'reviewed'
    const checkRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ status: string }>(
        `SELECT status FROM public.satsang_reports WHERE id = $1;`,
        [reportId]
      );
    });
    expect(checkRes.rows[0]!.status).toBe("reviewed");
  });

  // --------------------------------------------------------------------------
  // TEST 9: Moderator cannot review reports from unrelated private rooms
  // --------------------------------------------------------------------------
  it("9. prevents moderator of unrelated private room from viewing or updating reports", async () => {
    // Devotee C creates private Room 2 (Devotee C is owner of Room 2)
    privateRoom2Id = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.rooms (slug, name, visibility, owner_id, topic, category)
         VALUES ('vrindavan-sevaks', 'Vrindavan Sevaks', 'private', $1, 'seva', 'seva')
         RETURNING id;`,
        [DEVOTEE_C]
      );
      return res.rows[0]!.id;
    });

    // Devotee C (moderator of Room 2 only) attempts to view report from Room 1
    const viewRes = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      return await tx.query(`SELECT * FROM public.satsang_reports WHERE id = $1;`, [reportId]);
    });
    expect(viewRes.rows).toHaveLength(0);

    // Devotee C attempts to update report from Room 1
    const updateRes = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      return await tx.query(
        `UPDATE public.satsang_reports SET status = 'action_taken' WHERE id = $1;`,
        [reportId]
      );
    });
    expect(updateRes.affectedRows).toBe(0);
  });

  // --------------------------------------------------------------------------
  // TEST 10: Ordinary users cannot view hidden discussions
  // --------------------------------------------------------------------------
  it("10. suppresses hidden discussions from ordinary devotees who are not author or moderator", async () => {
    // Room 1 Moderator hides the discussion via moderate RPC
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `SELECT public.moderate_satsang_discussion($1, NULL, NULL, 'hidden');`,
        [room1DiscId]
      );
    });

    // Devotee C (unrelated user, not author, not moderator of Room 1) queries discussions
    const viewRes = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      return await tx.query(`SELECT id FROM public.satsang_discussions WHERE id = $1;`, [
        room1DiscId,
      ]);
    });
    expect(viewRes.rows).toHaveLength(0);
  });

  // --------------------------------------------------------------------------
  // TEST 11: Authorized moderators and authors can inspect hidden discussions
  // --------------------------------------------------------------------------
  it("11. allows original author and authorized room moderator to view their hidden discussions", async () => {
    // Devotee B (original author of room1DiscId) queries discussions
    const authorView = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query<{ id: string; status: string }>(
        `SELECT id, status FROM public.satsang_discussions WHERE id = $1;`,
        [room1DiscId]
      );
    });
    expect(authorView.rows).toHaveLength(1);
    expect(authorView.rows[0]!.status).toBe("hidden");

    // Devotee A (Room 1 owner/moderator) queries discussions
    const modView = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ id: string; status: string }>(
        `SELECT id, status FROM public.satsang_discussions WHERE id = $1;`,
        [room1DiscId]
      );
    });
    expect(modView.rows).toHaveLength(1);
    expect(modView.rows[0]!.status).toBe("hidden");
  });

  // --------------------------------------------------------------------------
  // TEST 12: Blocked-user filtering remains effective
  // --------------------------------------------------------------------------
  it("12. enforces bidirectional blocking across discussions, replies, and resources", async () => {
    // Devotee B posts a visible discussion
    const discBId = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_discussions (author_id, title, content, topic)
         VALUES ($1, 'Devotee B Philosophical Thought', 'Content to be hidden upon blocking.', 'bhakti_philosophy')
         RETURNING id;`,
        [DEVOTEE_B]
      );
      return res.rows[0]!.id;
    });

    // Devotee A blocks Devotee B
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ($1, $2);`,
        [DEVOTEE_A, DEVOTEE_B]
      );
    });

    // Devotee A cannot see Devotee B's discussion
    const aDiscs = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query(`SELECT id FROM public.satsang_discussions WHERE id = $1;`, [discBId]);
    });
    expect(aDiscs.rows).toHaveLength(0);

    // Devotee B cannot see Devotee A's global discussion
    const bDiscs = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query(`SELECT id FROM public.satsang_discussions WHERE id = $1;`, [globalDiscId]);
    });
    expect(bDiscs.rows).toHaveLength(0);

    // Devotee B cannot reply to Devotee A's discussion
    await expect(
      asUser(testDb.db, DEVOTEE_B, async (tx) => {
        return await tx.query(
          `INSERT INTO public.satsang_discussion_replies (discussion_id, author_id, content)
           VALUES ($1, $2, 'Attempting reply while blocked');`,
          [globalDiscId, DEVOTEE_B]
        );
      })
    ).rejects.toThrow();

    // Devotee A unblocks Devotee B -> access restored
    await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      await tx.query(
        `DELETE FROM public.user_blocks WHERE blocker_id = $1 AND blocked_id = $2;`,
        [DEVOTEE_A, DEVOTEE_B]
      );
    });

    const restoredBDiscs = await asUser(testDb.db, DEVOTEE_B, async (tx) => {
      return await tx.query(`SELECT id FROM public.satsang_discussions WHERE id = $1;`, [globalDiscId]);
    });
    expect(restoredBDiscs.rows).toHaveLength(1);
  });

  // --------------------------------------------------------------------------
  // TEST 13: DELETE rate limiting and IP extraction hardening
  // --------------------------------------------------------------------------
  it("13. enforces DELETE rate limiting and hardens client IP extraction", () => {
    resetRateLimitStore();

    const mockRequest = new Request("https://smaran.app/api/satsang/discussions/test-id", {
      method: "DELETE",
      headers: { "x-real-ip": "192.168.1.100" },
    });

    // Limit of 10 DELETEs per hour
    for (let i = 0; i < 10; i++) {
      const res = enforceApiRateLimit({
        request: mockRequest,
        bucket: "satsang_discussion_delete",
        userId: DEVOTEE_A,
        limit: 10,
        windowMs: 60 * 60 * 1000,
      });
      expect(res).toBeNull();
    }

    // 11th request returns 429
    const blockedRes = enforceApiRateLimit({
      request: mockRequest,
      bucket: "satsang_discussion_delete",
      userId: DEVOTEE_A,
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    expect(blockedRes).not.toBeNull();
    expect(blockedRes?.status).toBe(429);
    expect(blockedRes?.headers.get("Retry-After")).toBeTruthy();
    expect(blockedRes?.headers.get("X-RateLimit-Remaining")).toBe("0");

    // Test IP extraction security: spoofed X-Forwarded-For is rejected or sanitized
    const spoofedRequest = new Request("https://smaran.app/api/satsang", {
      headers: {
        "x-forwarded-for": "malicious-spoof, 203.0.113.195",
      },
    });
    const extractedIp = extractClientIp(spoofedRequest);
    expect(extractedIp).toBe("203.0.113.195"); // Picked valid IP closest to proxy

    const invalidRequest = new Request("https://smaran.app/api/satsang", {
      headers: {
        "x-forwarded-for": "attacker-garbage-string",
      },
    });
    const fallbackIp = extractClientIp(invalidRequest);
    expect(fallbackIp).toBe("anonymous-client"); // Sanitized to fallback
  });

  // --------------------------------------------------------------------------
  // TEST 14: Existing public and private room behavior remains unchanged
  // --------------------------------------------------------------------------
  it("14. verifies public and private room isolation and moderation RPC work as designed", async () => {
    // Devotee A schedules a private event in Room 1
    privateEventId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_events (room_id, host_id, title, topic, event_date, duration_minutes)
         VALUES ($1, $2, 'Confidential Sangha', 'Bhakti', now() + INTERVAL '1 day', 60)
         RETURNING id;`,
        [privateRoomId, DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Devotee C (non-member of Room 1) cannot RSVP to private event
    await expect(
      asUser(testDb.db, DEVOTEE_C, async (tx) => {
        return await tx.query(
          `INSERT INTO public.satsang_event_rsvps (event_id, user_id, status)
           VALUES ($1, $2, 'going');`,
          [privateEventId, DEVOTEE_C]
        );
      })
    ).rejects.toThrow();

    // Devotee A creates public room
    publicRoomId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.rooms (slug, name, visibility, owner_id, topic, category)
         VALUES ('public-harinama-circle', 'Public Harinama Circle', 'public', $1, 'nama_japa', 'nama_japa')
         RETURNING id;`,
        [DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Schedule public event
    publicEventId = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.satsang_events (room_id, host_id, title, topic, event_date, duration_minutes)
         VALUES ($1, $2, 'Public Janmashtami Kirtan', 'Kirtan', now() + INTERVAL '2 days', 90)
         RETURNING id;`,
        [publicRoomId, DEVOTEE_A]
      );
      return res.rows[0]!.id;
    });

    // Devotee C can RSVP to public event
    await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      await tx.query(
        `INSERT INTO public.satsang_event_rsvps (event_id, user_id, status) VALUES ($1, $2, 'going');`,
        [publicEventId, DEVOTEE_C]
      );
    });

    const rsvpCheck = await asUser(testDb.db, DEVOTEE_C, async (tx) => {
      return await tx.query(`SELECT * FROM public.satsang_event_rsvps WHERE event_id = $1;`, [
        publicEventId,
      ]);
    });
    expect(rsvpCheck.rows.length).toBeGreaterThanOrEqual(1);

    // Devotee A moderates (pins and locks) Room 1 discussion via moderate RPC
    const modRes = await asUser(testDb.db, DEVOTEE_A, async (tx) => {
      return await tx.query<{ moderate_satsang_discussion: { is_pinned: boolean; is_locked: boolean } }>(
        `SELECT public.moderate_satsang_discussion($1, TRUE, TRUE, NULL);`,
        [room1DiscId]
      );
    });
    expect(modRes.rows[0]!.moderate_satsang_discussion.is_pinned).toBe(true);
    expect(modRes.rows[0]!.moderate_satsang_discussion.is_locked).toBe(true);
  });
});
