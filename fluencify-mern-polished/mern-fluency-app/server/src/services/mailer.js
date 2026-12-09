import axios from "axios";

// Sends mail through Brevo's HTTPS API (free tier). SMTP is avoided because many free hosts block it.
// Required env vars: BREVO_API_KEY and MAIL_FROM (a sender address verified in Brevo).
export async function sendMail({ to, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.MAIL_FROM;

  if (!apiKey || !fromEmail) {
    console.warn("Email is not configured (BREVO_API_KEY / MAIL_FROM); message not sent.");
    return false;
  }

  await axios.post(
    process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email",
    {
      sender: { name: process.env.MAIL_FROM_NAME || "StutterSense", email: fromEmail },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    },
    { headers: { "api-key": apiKey, "content-type": "application/json" }, timeout: 15000 }
  );
  return true;
}

export function clientBaseUrl() {
  const explicit = process.env.CLIENT_URL;
  const firstOrigin = (process.env.CLIENT_ORIGIN || "").split(",")[0];
  return (explicit || firstOrigin || "https://stuttering-analyzer-new.vercel.app")
    .trim()
    .replace(/\/+$/, "");
}
