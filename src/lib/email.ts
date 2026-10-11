import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

interface ManagerInviteEmailProps {
  to: string;
  managerName?: string;
  restaurantName: string;
  temporaryPassword: string;
  loginUrl?: string;
}

/**
 * Sends a welcome email to the newly assigned Restaurant Manager
 * containing their temporary password and dashboard login link.
 */
export async function sendManagerInviteEmail({
  to,
  managerName = "Restaurant Manager",
  restaurantName,
  temporaryPassword,
  loginUrl,
}: ManagerInviteEmailProps) {
  const appUrl = loginUrl || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const loginLink = `${appUrl}/login`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0a0a0a; color: #f5f5f5; margin: 0; padding: 40px 20px; }
          .container { max-width: 560px; margin: 0 auto; background-color: #171717; border: 1px solid #262626; border-radius: 20px; padding: 32px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
          .logo { font-size: 24px; font-weight: 900; color: #ff6b35; margin-bottom: 24px; }
          .title { font-size: 20px; font-weight: 800; color: #ffffff; margin-bottom: 8px; }
          .subtitle { font-size: 14px; color: #a3a3a3; line-height: 1.5; margin-bottom: 24px; }
          .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; background-color: rgba(255, 107, 53, 0.1); border: 1px solid rgba(255, 107, 53, 0.3); color: #ff6b35; font-size: 12px; font-weight: 700; margin-bottom: 16px; }
          .card { background-color: #0f0f0f; border: 1px solid #2e2e2e; border-radius: 14px; padding: 20px; margin-bottom: 24px; }
          .info-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13px; }
          .info-label { color: #737373; font-weight: 600; }
          .info-value { color: #ffffff; font-weight: 700; }
          .code-box { background-color: #000000; border: 1px dashed #ff6b35; border-radius: 10px; padding: 14px; text-align: center; margin-top: 14px; }
          .code-label { font-size: 11px; color: #a3a3a3; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
          .temp-password { font-family: monospace; font-size: 22px; font-weight: 900; color: #ff6b35; letter-spacing: 0.1em; }
          .btn { display: block; width: 100%; box-sizing: border-box; text-align: center; padding: 14px; background: linear-gradient(135deg, #ff6b35, #ea580c); color: #000000 !important; font-weight: 900; font-size: 14px; border-radius: 12px; text-decoration: none; margin-bottom: 20px; }
          .footer-note { font-size: 12px; color: #737373; line-height: 1.5; border-top: 1px solid #262626; padding-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="logo">Seatly</div>
          <div class="badge">Restaurant Manager Assignment</div>
          <h1 class="title">Welcome, ${managerName}!</h1>
          <p class="subtitle">
            You have been assigned as the <strong>Restaurant Manager</strong> for <strong>${restaurantName}</strong>. You now have operational control over floor matrix, reservations, and guest QR check-ins.
          </p>

          <div class="card">
            <div class="info-row">
              <span class="info-label">Venue:</span>
              <span class="info-value">${restaurantName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Login Email:</span>
              <span class="info-value">${to}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Role:</span>
              <span class="info-value">RESTAURANT MANAGER</span>
            </div>

            <div class="code-box">
              <div class="code-label">Your Temporary Password</div>
              <div class="temp-password">${temporaryPassword}</div>
            </div>
          </div>

          <a href="${loginLink}" class="btn">Log In to Manager Dashboard</a>

          <div class="footer-note">
            ⚠️ <strong>Security Notice:</strong> You will be required to update this temporary password upon your first login. Please do not share this password with anyone.
          </div>
        </div>
      </body>
    </html>
  `;

  // Always log to server terminal for developer convenience
  console.log(`\n======================================================`);
  console.log(`📨 MANAGER INVITE EMAIL [${to}]`);
  console.log(`Restaurant: ${restaurantName}`);
  console.log(`Temporary Password: ${temporaryPassword}`);
  console.log(`Login URL: ${loginLink}`);
  console.log(`======================================================\n`);

  if (!resend) {
    console.warn("⚠️ RESEND_API_KEY is not configured. Email logged to console only.");
    return { success: true, simulated: true };
  }

  try {
    const fromAddress = process.env.EMAIL_FROM || "onboarding@resend.dev";
    const data = await resend.emails.send({
      from: `Seatly <${fromAddress}>`,
      to: [to],
      subject: `Manager Access: ${restaurantName} on Seatly`,
      html: htmlContent,
    });

    return { success: true, data };
  } catch (error: unknown) {
    console.error("Failed to send manager invite email via Resend:", error);
    // Return success: false with error details, but password was logged to console
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to deliver email.",
      temporaryPassword,
    };
  }
}
