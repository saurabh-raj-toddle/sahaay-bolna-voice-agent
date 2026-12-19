import { Journey } from "./journey.ts";
import { z } from "zod";
export const Actions = z.enum([
  "highlight",
  "scroll",
  "click",
  "fill",
  "select",
  "check",
  "uncheck",
]);
export type Action = z.infer<typeof Actions>;
export const Mode = z.enum(["guide", "control", "paused"]);
export type Mode = z.infer<typeof Mode>;
export const Context = z.object({
  journey: Journey.optional(),
  title: z.string().max(120),
  page_version: z.string().max(16),
  elements: z
    .array(
      z.object({
        id: z.string().regex(/^[\w-]{1,64}$/),
        label: z.string().max(140),
        role: z.string().max(24),
        actions: z.array(Actions).max(7),
        options: z.array(z.string().max(60)).max(32).optional(),
        value: z.string().max(80).optional(),
        in_view: z.boolean().optional(),
        focused: z.boolean().optional(),
        expanded: z.boolean().optional(),
        selected: z.boolean().optional(),
        checked: z.boolean().optional(),
      }),
    )
    .max(40),
});
export type Context = z.infer<typeof Context>;
export const Request = z.object({
  action: Actions,
  element_id: z.string().regex(/^[\w-]{1,64}$/),
  page_version: z.coerce.string().regex(/^\d{1,12}$/),
  value: z.string().max(80).optional(),
});
export type Intent = z.infer<typeof Request>;
export const Command = Request.extend({
  action_id: z.string(),
  expires_at_ms: z.number(),
  epoch: z.number(),
});
export type Command = z.infer<typeof Command>;
export const Result = z.object({
  ok: z.boolean(),
  action_id: z.string(),
  code: z.string().optional(),
  message: z.string().max(200).optional(),
  context: Context.optional(),
});
export const fail = (code: string) => ({ ok: false as const, code });
export function validate(p: Context, mode: Mode, a: Intent) {
  if (mode === "paused") return "PAUSED";
  if (mode !== "control" && !["highlight", "scroll"].includes(a.action))
    return "CONTROL_REQUIRED";
  if (p.page_version !== a.page_version) return "STALE_PAGE";
  const target = p.elements.find((e) => e.id === a.element_id);
  if (!target || !target.actions.includes(a.action)) return "RESTRICTED";
  if (a.action === "select" && (!a.value || !target.options?.includes(a.value)))
    return "INVALID_OPTION";
  if (a.action === "fill" && !a.value?.trim()) return "INVALID_ARGUMENT";
}
