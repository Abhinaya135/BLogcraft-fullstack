import { z } from "zod";

export const postIdParamSchema = z.object({
  id: z.coerce.number().int().positive("Post id must be a positive integer"),
});

export const listPostsQuerySchema = z.object({
  tag: z.string().trim().min(1).max(60).optional(),
  search: z.string().trim().min(1).max(120).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const tagIdsSchema = z
  .array(z.coerce.number().int().positive("Tag id must be a positive integer"))
  .max(20, "A post can have at most 20 tags");

export const createPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(160, "Title must be at most 160 characters"),
  summary: z
    .string()
    .trim()
    .max(300, "Summary must be at most 300 characters")
    .optional(),
  content: z
    .string()
    .trim()
    .min(1, "Content is required")
    .max(100000, "Content is too long"),
  status: z.enum(["draft", "published"]).default("draft"),
  tagIds: tagIdsSchema.optional().default([]),
});

export const updatePostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(160, "Title must be at most 160 characters")
      .optional(),
    summary: z
      .string()
      .trim()
      .max(300, "Summary must be at most 300 characters")
      .optional(),
    content: z
      .string()
      .trim()
      .min(1, "Content is required")
      .max(100000, "Content is too long")
      .optional(),
    status: z.enum(["draft", "published"]).optional(),
    tagIds: tagIdsSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });
