// Email the admins when someone asks to join the members area or a group, or sends an idea for a new one.
// The database calls this after each of those (see the join_request_emails and groups_and_newsletter migrations).
// It takes nothing from the caller: it only looks for requests nobody has been told about, so calling it twice does no harm.
import { handle, HttpError, json, serviceClient, SITE_URL } from "../_shared/common.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_API_URL = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails";
const MAIL_FROM = Deno.env.get("MAIL_FROM") ?? "";

Deno.serve(handle(async () => {
  if (!RESEND_API_KEY || !MAIL_FROM || !SITE_URL) throw new HttpError(500, "Email is not set up yet");
  const db = serviceClient();

  const admins = await db.from("profiles").select("contact_details(email)").eq("is_admin", true).eq("approved", true);
  if (admins.error) throw admins.error;
  // deno-lint-ignore no-explicit-any
  const to = admins.data.flatMap((p: any) => p.contact_details ?? []).map((c: { email: string }) => c.email).filter(Boolean);
  if (!to.length) throw new HttpError(500, "There is no admin to tell");

  // Mark them first, so two calls at once can't both send
  const claimed: { table: string; key: string; ids: string[] }[] = [];
  for (const [table, key] of [["access_requests", "id"], ["group_requests", "profile_id"], ["suggestions", "id"]]) {
    const rows = await db.from(table).update({ told_admins: true }).eq("told_admins", false).select(key);
    if (rows.error) throw rows.error;
    // deno-lint-ignore no-explicit-any
    if (rows.data.length) claimed.push({ table, key, ids: rows.data.map((r: any) => r[key]) });
  }
  if (!claimed.length) return json({ ok: true, told: 0 });

  // No names or messages in the email: those stay in the members area
  const text = [
    "Someone has asked to join, or sent an idea for a new group.",
    "",
    `See it and answer it here: ${SITE_URL}/members/requests.html`,
    "",
    "You get this email because you are an admin of the St Michael's members area.",
  ].join("\n");

  // One email each, so admins don't see each other's addresses
  const sent = await Promise.all(to.map((email: string) =>
    fetch(RESEND_API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: MAIL_FROM, to: [email], subject: "The members area has something for you to answer", text }),
    }).then((r) => r.ok, () => false)
  ));
  if (!sent.includes(true)) {
    // Nobody heard, so the next request tries these again
    for (const { table, key, ids } of claimed) await db.from(table).update({ told_admins: false }).in(key, ids);
    throw new HttpError(502, "The email could not be sent");
  }
  return json({ ok: true, told: claimed.reduce((n, c) => n + c.ids.length, 0) });
}));
