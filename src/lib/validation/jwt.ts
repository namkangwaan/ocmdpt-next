import { z } from "zod";
import { roleEnumSchema } from "./roles.ts";

export const jwtPayloadSchema = z.looseObject({
  exp: z.number().finite(),
  userId: z.string().optional(),
  role: roleEnumSchema.optional(),
  roles: z.array(roleEnumSchema).optional(),
  groupId: z.string().nullish(),
  groupName: z.string().nullish(),
  agencyId: z.string().nullish(),
  mustChangePassword: z.boolean().optional(),
});

export type ParsedJwtPayload = z.infer<typeof jwtPayloadSchema>;

/**
 * Decode a JWT's base64url payload without signature verification
 * (Go backend verifies signatures on every API call) and validate its shape.
 */
export function parseJwtPayload(token: string): ParsedJwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json: unknown = JSON.parse(
      Buffer.from(padded, "base64").toString("utf8"),
    );
    const parsed = jwtPayloadSchema.safeParse(json);
    if (!parsed.success) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
