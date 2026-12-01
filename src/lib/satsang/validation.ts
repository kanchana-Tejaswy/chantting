import { z } from "zod";

export const createDiscussionInputSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(160, "Title must be 160 characters or fewer."),
  content: z
    .string()
    .trim()
    .min(5, "Content must be at least 5 characters.")
    .max(5000, "Content must be 5000 characters or fewer."),
  topic: z.enum([
    "spiritual_questions",
    "personal_realizations",
    "gita_discussions",
    "bhakti_philosophy",
    "beginner_guidance",
    "general",
  ]),
});

export const createReplyInputSchema = z.object({
  discussionId: z.string().uuid(),
  parentReplyId: z.string().uuid().nullable().optional(),
  content: z
    .string()
    .trim()
    .min(2, "Reply must be at least 2 characters.")
    .max(2500, "Reply must be 2500 characters or fewer."),
});

export const toggleHelpfulReplySchema = z.object({
  replyId: z.string().uuid(),
  isHelpful: z.boolean(),
});

export const toggleBookmarkSchema = z.object({
  itemType: z.enum(["discussion", "resource"]),
  itemId: z.string().uuid(),
  bookmarked: z.boolean(),
});

export const createEventInputSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Event title must be at least 3 characters.")
    .max(140, "Event title must be 140 characters or fewer."),
  description: z.string().trim().max(2000).nullable().optional(),
  topic: z.string().trim().max(80).default("spiritual_gathering"),
  eventDate: z.string().datetime({ message: "Valid ISO date required." }),
  durationMinutes: z.coerce.number().int().min(10).max(480).default(60),
  timezone: z.string().trim().default("UTC"),
  locationInfo: z.string().trim().max(300).nullable().optional(),
});

export const rsvpEventInputSchema = z.object({
  eventId: z.string().uuid(),
  status: z.enum(["going", "interested", "not_attending"]),
});

export const createGroupJapaInputSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Gathering title must be at least 3 characters.")
    .max(140, "Gathering title must be 140 characters or fewer."),
  intention: z.string().trim().max(500).nullable().optional(),
  scheduledStart: z.string().datetime({ message: "Valid ISO date required." }),
  durationMinutes: z.coerce.number().int().min(5).max(240).default(30),
  targetRoundAspiration: z.coerce.number().int().min(1).max(64).nullable().optional(),
});

export const joinGroupJapaInputSchema = z.object({
  sessionId: z.string().uuid(),
  status: z.enum(["registered", "active", "completed", "left"]),
});

export const createResourceInputSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(160, "Title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(3000, "Description must be 3000 characters or fewer."),
  topic: z.string().trim().max(80).default("bhakti_philosophy"),
  resourceType: z.enum([
    "reflection",
    "study_notes",
    "kirtan_reference",
    "lecture_summary",
    "article",
  ]),
  externalUrl: z
    .string()
    .trim()
    .url("Please enter a valid https:// URL.")
    .max(1024)
    .nullable()
    .optional(),
});

export const createReportInputSchema = z.object({
  targetType: z.enum(["discussion", "reply", "resource", "user"]),
  targetId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(100),
  details: z.string().trim().max(1000).nullable().optional(),
});

export const blockUserInputSchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(["block", "unblock"]),
});
