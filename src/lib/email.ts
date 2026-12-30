import { getEmailResetConfig } from "./auth-features";

export const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_REQUEST_TIMEOUT_MS = 8_000;

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PasswordResetEmailContent {
  subject: string;
  html: string;
  text: string;
}

export function buildPasswordResetEmailContent(params: {
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}): PasswordResetEmailContent {
  const safeName = params.name.trim() || "Petualang";
  const escapedName = escapeHtml(safeName);
  const escapedUrl = escapeHtml(params.resetUrl);
  const minutes = Math.max(1, Math.trunc(params.expiresMinutes));

  const subject = "Atur Ulang Kata Sandi — Aruji Quest";

  const text = [
    `Halo ${safeName},`,
    "",
    "Kami menerima permintaan untuk mengatur ulang kata sandi akun Aruji Quest Anda.",
    `Buka tautan berikut untuk membuat kata sandi baru (berlaku selama ${minutes} menit, sekali pakai):`,
    params.resetUrl,
    "",
    "Jika Anda tidak merasa meminta pengaturan ulang kata sandi, abaikan email ini. Akun Anda tetap aman.",
    "",
    "— Tim Aruji Quest (主クエスト)",
  ].join("\n");

  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#070b14;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070b14;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;">
            <tr>
              <td style="text-align:center;padding-bottom:20px;">
                <span style="display:inline-block;padding:6px 14px;border-radius:999px;border:1px solid rgba(225,29,72,0.45);background-color:rgba(225,29,72,0.12);color:#fecdd3;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                  Aruji Quest · 主クエスト
                </span>
              </td>
            </tr>
            <tr>
              <td>
                <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#f8fafc;">Atur Ulang Kata Sandi</h1>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  Halo <strong style="color:#f8fafc;">${escapedName}</strong>,
                </p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  Kami menerima permintaan untuk mengatur ulang kata sandi akun Aruji Quest Anda. Klik tombol di bawah ini untuk membuat kata sandi baru. Tautan berlaku selama <strong style="color:#fbbf24;">${minutes} menit</strong> dan hanya dapat digunakan satu kali.
                </p>
                <p style="margin:0 0 24px;text-align:center;">
                  <a href="${escapedUrl}" style="display:inline-block;background-color:#dc2626;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 28px;border-radius:10px;">
                    Atur Ulang Kata Sandi
                  </a>
                </p>
                <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#94a3b8;">
                  Jika tombol tidak berfungsi, salin dan tempel tautan ini ke browser Anda:
                </p>
                <p style="margin:0 0 24px;font-size:12px;line-height:1.5;word-break:break-all;color:#fbbf24;">
                  ${escapedUrl}
                </p>
                <hr style="border:none;border-top:1px solid #1e293b;margin:20px 0;" />
                <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
                  Jika Anda tidak merasa meminta pengaturan ulang kata sandi, abaikan email ini. Kata sandi akun Anda tidak akan berubah.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export interface SendPasswordResetEmailResult {
  delivered: boolean;
  mode: "resend" | "console";
  messageId: string | null;
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes?: number;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<SendPasswordResetEmailResult> {
  const env = params.env ?? process.env;
  const fetchImpl = params.fetchImpl ?? fetch;
  const config = getEmailResetConfig(env);
  const expiresMinutes = params.expiresMinutes ?? 30;

  if (!config.enabled || config.mode === "disabled") {
    throw new Error("Layanan email atur ulang kata sandi sedang tidak aktif.");
  }

  const content = buildPasswordResetEmailContent({
    name: params.name,
    resetUrl: params.resetUrl,
    expiresMinutes,
  });

  if (config.mode === "console") {
    console.info(
      [
        "",
        "============================================================",
        "[DEV] Email Atur Ulang Kata Sandi (Mode Console)",
        `Tujuan  : ${params.to}`,
        `Subjek  : ${content.subject}`,
        `Berlaku : ${expiresMinutes} menit`,
        `Tautan  : ${params.resetUrl}`,
        "============================================================",
        "",
      ].join("\n"),
    );
    return { delivered: true, mode: "console", messageId: null };
  }

  if (!config.apiKey) {
    throw new Error("Konfigurasi layanan email belum lengkap.");
  }

  let response: Response;
  try {
    response = await fetchImpl(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [params.to],
        subject: content.subject,
        html: content.html,
        text: content.text,
      }),
      signal: AbortSignal.timeout(EMAIL_REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown_error";
    console.error(`[email] gagal menghubungi Resend API (${reason}).`);
    throw new Error("Gagal mengirim email atur ulang kata sandi.");
  }

  if (!response.ok) {
    console.error(
      `[email] Resend API mengembalikan HTTP ${response.status} saat mengirim email reset.`,
    );
    throw new Error("Gagal mengirim email atur ulang kata sandi.");
  }

  const payload = (await response.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  const messageId = typeof payload?.id === "string" ? payload.id : null;

  return { delivered: true, mode: "resend", messageId };
}
