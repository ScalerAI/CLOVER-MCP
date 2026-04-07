# Clover MCP Server — Setup Guide
## Connect Claude to your Clover menu in 4 steps

---

## STEP 1 — Get Your Clover API Credentials

1. Log into your Clover account at https://www.clover.com
2. Go to **Account & Setup** (top right menu)
3. Click **API Access**
4. Copy your **Merchant ID** (looks like: XXXXXXXXXXXXXXX)
5. Click **Generate Token** and copy the token

⚠️ Keep these safe — treat them like passwords!

---

## STEP 2 — Set Up the Server (on Railway — recommended for beginners)

Railway is a free hosting platform. No credit card needed to start.

1. Go to https://railway.app and sign up (free)
2. Click **New Project → Deploy from GitHub repo**
   - OR click **New Project → Empty Project** and use their file uploader
3. Upload all 3 files from this folder:
   - `index.js`
   - `package.json`
   - `.env.example`
4. In Railway, go to your project → **Variables** tab
5. Add these 3 variables (click "Add Variable" for each):
   ```
   CLOVER_API_TOKEN    = (paste your token)
   CLOVER_MERCHANT_ID  = (paste your merchant ID)
   CLOVER_ENV          = sandbox
   ```
6. Railway will automatically install and start the server
7. Go to **Settings → Networking** and click **Generate Domain**
8. Copy the URL it gives you — it looks like: `https://your-app.up.railway.app`

---

## STEP 3 — Connect to Claude.ai

1. Go to https://claude.ai
2. Click your profile icon → **Settings**
3. Click **Integrations** (or "Connectors")
4. Click **Add Integration**
5. Paste your Railway URL from Step 2
6. Name it "Clover Menu"
7. Save it

---

## STEP 4 — Test It!

Start a conversation with Claude and try:

> "Show me all my Clover menu categories"

> "Add a new item called 'Spicy Chicken Sandwich' for $12.99 in the Sandwiches category"

> "Update the price of item [ID] to $14.99"

---

## Troubleshooting

**"Clover API error 401"** → Your API token is wrong or expired. Regenerate it in Clover.

**"Clover API error 404"** → Your Merchant ID is wrong. Double-check it in Clover.

**Claude says it can't find the tool** → Make sure the Railway server is running (green dot in Railway dashboard) and the URL is correct in Claude settings.

**Want to switch from sandbox to production?** → Change `CLOVER_ENV` variable in Railway from `sandbox` to `production`. Only do this when you've tested everything!

---

## Files in This Package

| File | What it does |
|------|-------------|
| `index.js` | The MCP server — handles all Clover API calls |
| `package.json` | Tells Node.js what packages to install |
| `.env.example` | Template for your credentials (rename to `.env` if running locally) |
| `SETUP.md` | This guide |

---

## What Claude Can Do With This

Once connected, Claude can:
- 📋 **List** all your categories and items
- ➕ **Add** new menu items with name, price, description, and category
- ✏️ **Update** existing items (change prices, descriptions, hide/show items)
- 🗂️ **Create** new menu categories
- 🔗 **Assign** items to categories
- 🗑️ **Delete** items

Just talk to Claude naturally — no technical knowledge needed once it's set up!
