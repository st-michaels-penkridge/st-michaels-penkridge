// Email a newsletter to everyone who asked for it, once. Editors and admins only, with their two-step code.
// Body: { id }
import { getCaller, handle, HttpError, isUuid, json, readJson, serviceClient, SITE_URL } from "../_shared/common.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_API_URL = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails";
const MAIL_FROM = Deno.env.get("MAIL_FROM") ?? "";
const AT_ONCE = 100; // the most Resend takes in one go

Deno.serve(handle(async (req) => {
  const caller = await getCaller(req);
  const allowed = await caller.db.rpc("is_editor");
  if (allowed.error || allowed.data !== true) throw new HttpError(403, "Only an editor who has signed in with their two-step code can do this");
  const { id } = await readJson(req);
  if (!isUuid(id)) throw new HttpError(400, "Which newsletter?");
  if (!RESEND_API_KEY || !MAIL_FROM || !SITE_URL) throw new HttpError(500, "Email is not set up yet");

  const db = serviceClient();
  const people = await db.rpc("newsletter_addresses");
  if (people.error) throw people.error;

  // Mark it sent first, so pressing the button twice can't send it twice
  const claimed = await db.from("newsletters").update({ sent_at: new Date().toISOString() })
    .eq("id", id).is("sent_at", null).select("title, body").maybeSingle();
  if (claimed.error) throw claimed.error;
  if (!claimed.data) throw new HttpError(400, "That newsletter has already gone, or was removed");
  const { title, body } = claimed.data;

  const emails = (people.data as { email: string; token: string }[]).map(({ email, token }) => {
    const stop = `${SITE_URL}/members/newsletter.html?stop=${token}`;
    return {
      from: MAIL_FROM,
      to: [email],
      subject: title,
      text: `${body}\n\n--\nSt Michael and All Angels, Penkridge. The Rectory, New Road, Penkridge ST19 5DN\nYou asked for this newsletter. To stop it: ${stop}`,
      headers: { "List-Unsubscribe": `<${stop}>` },
    };
  });
  let sent = 0;
  for (let i = 0; i < emails.length; i += AT_ONCE) {
    const some = emails.slice(i, i + AT_ONCE);
    const res = await fetch(`${RESEND_API_URL}/batch`, {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(some),
    });
    if (res.ok) sent += some.length;
    else console.error("Newsletter batch not sent", res.status, await res.text());
  }
  if (emails.length && !sent) {
    // Nobody got it, so it can be tried again
    await db.from("newsletters").update({ sent_at: null }).eq("id", id);
    throw new HttpError(502, "The email could not be sent. Please try again later");
  }
  return json({ ok: true, sent, missed: emails.length - sent });
}));
