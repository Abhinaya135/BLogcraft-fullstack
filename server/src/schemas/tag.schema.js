import { z } from "zod";

export const tagIdParamSchema = z.object({
  id: z.coerce.number().int().positive("Tag id must be a positive integer"),
});

const tagBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tag name is required")
    .max(40, "Tag name must be at most 40 characters"),
});

export const createTagSchema = tagBodySchema;
export const updateTagSchema = tagBodySchema;
