import "dotenv/config";
import express from "express";
import { Resend } from "resend";

const app = express();
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const FROM_EMAIL = process.env.FROM_EMAIL || "onboarding@resend.dev";
const DEFAULT_TO_EMAIL = process.env.DEFAULT_TO_EMAIL || "";
const APP_DOWNLOAD_URL = process.env.APP_DOWNLOAD_URL || "https://apps.apple.com";

// Configured for Samsotech LLC
const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID || "38Z4P62K34";
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID || "com.samsotech.CardkeySamsoDemoWeb";

// Preset payloads per card type
const PRESETS = {
  ultralight_c: {
    cardType: "ultralight_c",
    dataToWrite:
      "GdQtCfLIqEiCQggVkVCTIUZrO0CNDYIQh+0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAz2FSp6EB1lvmv7k8RavJHuK0vnHMU+Ab4jfF6hRGAqWmzb6zYVFhzS06MctOnt4+gjCWJhA+R7RFXqunJ8zoWz6ND2tLuzB9",
    defaultKeyHex: "425245414B4D454946594F5543414E213000"
  },
  ultralight_aes: {
    cardType: "ultralight_aes",
    dataToWrite: "",
    defaultKeyHex: ""
  }
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// 1. Universal Link association file
app.get("/.well-known/apple-app-site-association", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.status(200).json({
    applinks: {
      apps: [],
      details: [
        {
          appIDs: [`${APPLE_TEAM_ID}.${IOS_BUNDLE_ID}`],
          components: [{ "/": "/cut*" }]
        }
      ]
    }
  });
});

// // 2. Fallback page when the app is NOT installed on the iPhone
// app.get("/cut", (req, res) => {
//   const propertyId = escapeHtml(req.query.propertyId || "");
//   const cardType = escapeHtml(req.query.cardType || "");
//   const room = escapeHtml(req.query.room || "");
//   const safeDownloadUrl = escapeHtml(APP_DOWNLOAD_URL);

//   res.status(200).send(`<!doctype html>
// <html lang="en">
//   <head>
//     <meta charset="utf-8" />
//     <meta name="viewport" content="width=device-width, initial-scale=1" />
//     <title>Cardkey Samso Demo — Install App</title>
//   </head>
//   <body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; max-width: 480px; margin: 0 auto;">
//     <h2>Key Card Encoding Link</h2>
//     <p><strong>Property ID:</strong> ${propertyId || "N/A"}</p>
//     <p><strong>Card Type:</strong> ${cardType || "N/A"}</p>
//     <p><strong>Room:</strong> ${room || "N/A"}</p>
//     <p>If the app did not open automatically, install or open the app below:</p>
//     <a href="${safeDownloadUrl}" style="display:inline-block;padding:12px 18px;background:#007aff;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">
//       Get / Open App
//     </a>
//   </body>
// </html>`);
// });


// 2. Fallback page when opened in an in-app browser (e.g. Gmail) or when app is NOT installed
app.get("/cut", (req, res) => {
  const propertyId = escapeHtml(req.query.propertyId || "");
  const cardType = escapeHtml(req.query.cardType || "");
  const room = escapeHtml(req.query.room || "");
  const safeDownloadUrl = escapeHtml(APP_DOWNLOAD_URL);

  const queryIndex = req.originalUrl.indexOf("?");
  const queryString = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : "";
  const safeDeepLink = escapeHtml(`cardkeysamso://cut${queryString}`);

  res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Cardkey Samso Demo — Open App</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; max-width: 480px; margin: 0 auto;">
    <h2>Key Card Encoding Link</h2>
    <p><strong>Property ID:</strong> ${propertyId || "N/A"}</p>
    <p><strong>Card Type:</strong> ${cardType || "N/A"}</p>
    <p><strong>Room:</strong> ${room || "N/A"}</p>
    <p>Tap below to open your key card in the app:</p>
    <p>
      <a href="${safeDeepLink}" style="display:inline-block;padding:12px 18px;background:#007aff;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">
        Open Cardkey Samso Demo
      </a>
    </p>
    <p style="margin-top:20px;font-size:14px;color:#475569;">
      Don't have the app installed yet? <a href="${safeDownloadUrl}">Download on the App Store</a>
    </p>
  </body>
</html>`);
});



// 3. Simple Web UI with two buttons: Encode Ultralight C & Encode Ultralight AES
app.get("/ui", (_req, res) => {
  res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Key Card Trigger UI</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; max-width: 520px; margin: 0 auto; background: #f8fafc; color: #0f172a; }
      .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; }
      label { display: block; font-size: 13px; font-weight: 600; margin-top: 12px; margin-bottom: 4px; }
      input { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 15px; }
      .row { display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap; }
      button { flex: 1; min-width: 180px; padding: 12px 14px; border: none; border-radius: 8px; font-size: 15px; font-weight: 600; cursor: pointer; color: #fff; }
      .btn-c { background: #0284c7; }
      .btn-aes { background: #0f766e; }
      .status { margin-top: 16px; padding: 12px; border-radius: 8px; background: #f1f5f9; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>Send Key Card Link</h2>
      <label for="email">Recipient Email</label>
      <input id="email" type="email" value="${escapeHtml(DEFAULT_TO_EMAIL)}" placeholder="user@example.com" required />

      <label for="propertyId">Property ID</label>
      <input id="propertyId" type="text" value="prop_1" required />

      <label for="room">Room Number</label>
      <input id="room" type="text" value="101" />

      <div class="row">
        <button class="btn-c" type="button" onclick="sendLink('ultralight_c')">Encode Ultralight C</button>
        <button class="btn-aes" type="button" onclick="sendLink('ultralight_aes')">Encode Ultralight AES</button>
      </div>

      <div id="status" class="status">Ready. Choose a card type to generate and email the Universal Link.</div>
    </div>

    <script>
      async function sendLink(cardType) {
        const statusEl = document.getElementById("status");
        const email = document.getElementById("email").value.trim();
        const propertyId = document.getElementById("propertyId").value.trim();
        const room = document.getElementById("room").value.trim();

        if (!email || !propertyId) {
          statusEl.textContent = "Please enter both Recipient Email and Property ID.";
          return;
        }

        statusEl.textContent = "Sending " + cardType + " link...";

        try {
          const res = await fetch("/send-key-link", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, propertyId, cardType, room })
          });
          const data = await res.json();
          if (!res.ok) {
            statusEl.textContent = "Error: " + JSON.stringify(data, null, 2);
            return;
          }
          statusEl.textContent = "Sent!\\nLink: " + data.link;
        } catch (err) {
          statusEl.textContent = "Request failed: " + err.message;
        }
      }
    </script>
  </body>
</html>`);
});

// 4. API endpoint: builds Universal Link with card parameters and emails it
app.post("/send-key-link", async (req, res) => {
  const { email, propertyId, cardType, room, dataToWrite, defaultKeyHex } = req.body ?? {};

  if (!email || !propertyId || !cardType) {
    return res.status(400).json({
      error: "email, propertyId, and cardType are required"
    });
  }

  const normalizedType = String(cardType).toLowerCase();
  if (!["ultralight_c", "ultralight_aes"].includes(normalizedType)) {
    return res.status(400).json({
      error: "cardType must be ultralight_c or ultralight_aes"
    });
  }

  const preset = PRESETS[normalizedType];
  const resolvedDataToWrite = dataToWrite ?? preset.dataToWrite;
  const resolvedDefaultKeyHex = defaultKeyHex ?? preset.defaultKeyHex;

  const cutUrl = new URL(`${BASE_URL}/cut`);
  cutUrl.searchParams.set("propertyId", String(propertyId));
  cutUrl.searchParams.set("cardType", normalizedType);
  if (room !== undefined && room !== null && String(room).length > 0) {
    cutUrl.searchParams.set("room", String(room));
  }
  if (resolvedDataToWrite) {
    cutUrl.searchParams.set("dataToWrite", String(resolvedDataToWrite));
  }
  if (resolvedDefaultKeyHex) {
    cutUrl.searchParams.set("defaultKeyHex", String(resolvedDefaultKeyHex));
  }

  const link = cutUrl.toString();

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [String(email)],
      subject: `Key Card Link — ${String(propertyId)} (${normalizedType})`,
      html: `
        <p>Your key card encoding link is ready:</p>
        <p><a href="${escapeHtml(link)}">Open Cardkey Samso Demo</a></p>
        <p>
          <strong>Property ID:</strong> ${escapeHtml(propertyId)}<br/>
          <strong>Card Type:</strong> ${escapeHtml(normalizedType)}<br/>
          <strong>Room:</strong> ${escapeHtml(room || "N/A")}
        </p>
      `
    });

    if (error) {
      return res.status(500).json({ error });
    }

    return res.status(200).json({
      sent: true,
      emailId: data?.id ?? null,
      link
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to send email"
    });
  }
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});