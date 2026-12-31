// Email a rota team when one of them can't make a date.
// The database calls this after each request for cover (see the cover_emails migration).
// It takes nothing from the caller: it only looks for requests nobody has been told about, so calling it twice does no harm.
import { handle, HttpError, json, serviceClient, SITE_URL } from "../_shared/common.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_API_URL = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails";
const MAIL_FROM = Deno.env.get("MAIL_FROM") ?? "";
const AT_ONCE = 100; // the most Resend takes in one go

interface Due {
  swap_id: string;
  email: string;
  full_name: string;
  rota: string;
  job: string;
  service: string;
  starts_at: string;
}

function message(r: Due) {
  const d = new Date(r.starts_at);
  const day = d.toLocaleDateString("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
  return {
    from: MAIL_FROM,
    to: [r.email],
    subject: `Can you cover ${day}?`,
    // Who asked and why stay in the members area
    text: [
      `Hello ${r.full_name.split(" ")[0] || "there"},`,
      "",
      `Someone on the ${r.rota} rota can't make ${day}. Could you do ${r.job}, for ${r.service} at ${time}?`,
      "",
      `If you can, take the date here: ${SITE_URL}/members/my-rota.html`,
      "",
      "Thank you,",
      "St Michael and All Angels, Penkridge",
      "",
      `You get this email because you are on the ${r.rota} rota at St Michael's. To stop, ask the rota lead or the parish office to take you off the rota.`,
    ].join("\n"),
  };
}

Deno.serve(handle(async () => {
  if (!RESEND_API_KEY || !MAIL_FROM || !SITE_URL) throw new HttpError(500, "Email is not set up yet");
  const db = serviceClient();
  const { data, error } = await db.rpc("claim_cover_emails");
  if (error) throw error;
  const due = (data ?? []) as Due[];

  let sent = 0;
  for (let i = 0; i < due.length; i += AT_ONCE) {
    const some = due.slice(i, i + AT_ONCE);
    const res = await fetch(`${RESEND_API_URL}/batch`, {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(some.map(message)),
    });
    if (res.ok) sent += some.length;
    else console.error("Cover emails not sent", res.status, await res.text());
  }
  if (due.length && !sent) {
    // Nobody heard, so the next request tries these again
    await db.from("swap_requests").update({ told_team: false }).in("id", [...new Set(due.map((r) => r.swap_id))]);
    throw new HttpError(502, "The email could not be sent");
  }
  return json({ ok: true, sent });
}));
