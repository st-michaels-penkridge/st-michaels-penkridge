// Email the admins when someone asks to join the members area.
// The database calls this after each new request (see the join_request_emails migration).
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
  const claimed = await db.from("access_requests").update({ told_admins: true }).eq("told_admins", false).select("id");
  if (claimed.error) throw claimed.error;
  const ids = claimed.data.map((r) => r.id);
  if (!ids.length) return json({ ok: true, told: 0 });

  // No names or messages in the email: those stay in the members area
  const who = ids.length === 1 ? "Someone has" : `${ids.length} people have`;
  const text = [
    `${who} asked to join the members area.`,
    "",
    `See who, and invite or decline them, here: ${SITE_URL}/members/people.html`,
    "",
    "You get this email because you are an admin of the St Michael's members area.",
  ].join("\n");

  // One email each, so admins don't see each other's addresses
  const sent = await Promise.all(to.map((email: string) =>
    fetch(RESEND_API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: MAIL_FROM, to: [email], subject: "Someone is asking to join the members area", text }),
    }).then((r) => r.ok, () => false)
  ));
  if (!sent.includes(true)) {
    // Nobody heard, so the next request tries these again
    await db.from("access_requests").update({ told_admins: false }).in("id", ids);
    throw new HttpError(502, "The email could not be sent");
  }
  return json({ ok: true, told: ids.length });
}));
