/**
 * @file app/api/auth/[...nextauth]/route.ts
 * @description Exposes Auth.js GET and POST route handlers for authentication callbacks and session endpoints.
 * @usedBy Next.js App Router
 */
import { handlers } from "@/auth";

export const { GET, POST } = handlers;