# 🇰🇪 Kenyan Coach — AI Running Intelligence

A web app that connects your Strava data with Claude AI to give you personalised Kenyan-method coaching, run analysis, and training plan generation.

---

## Features

- **Strava Integration** — fetches your last 90 days of runs automatically
- **AI Run Analysis** — Claude analyzes your pacing, volume, intensity distribution
- **Training Plan Generator** — Kenyan-method plans for 5K, 10K, Half Marathon, Procam Slam
- **Coach Chat** — ask anything, coach has context from your Strava data
- **Demo Mode** — works with sample data if you don't have a Strava token yet

---

## How to Run

This is a **pure HTML/CSS/JS app** — no build step, no Node.js required.

### Option 1: Open directly (simplest)
```
Just open index.html in your browser.
```
> ⚠️ The Anthropic API will be blocked by CORS in some browsers when opening from `file://`. Use Option 2 for best results.

### Option 2: Local server (recommended)
```bash
# Python 3
python3 -m http.server 3000

# Then open: http://localhost:3000
```

### Option 3: Deploy to GitHub Pages or Netlify
1. Push this folder to a GitHub repo
2. Enable GitHub Pages (Settings → Pages → Deploy from main branch)
3. Your app is live at `https://yourusername.github.io/kenyan-coach/`

---

## Setup (first time)

### 1. Anthropic API Key
- Go to [console.anthropic.com](https://console.anthropic.com)
- Create an API key
- Paste it in the setup screen

### 2. Strava Access Token
Getting a Strava token is a 2-step process:

**Quick method (for personal use):**
1. Go to [strava.com/settings/api](https://www.strava.com/settings/api)
2. Create an app (any name, website = localhost)
3. Note your Client ID and Client Secret
4. Visit this URL in your browser (replace YOUR_CLIENT_ID):
   ```
   https://www.strava.com/oauth/authorize?client_id=YOUR_CLIENT_ID&response_type=code&redirect_uri=http://localhost&approval_prompt=force&scope=activity:read_all
   ```
5. Click Authorize → you'll be redirected to `http://localhost?code=XXXX`
6. Copy that code, then run:
   ```bash
   curl -X POST https://www.strava.com/oauth/token \
     -d client_id=YOUR_CLIENT_ID \
     -d client_secret=YOUR_CLIENT_SECRET \
     -d code=THE_CODE_FROM_STEP_5 \
     -d grant_type=authorization_code
   ```
7. Copy the `access_token` from the response → paste into the app

**Token expires after 6 hours.** Use the `refresh_token` to get new ones. For persistent use, host a small backend.

---

## File Structure

```
kenyan-coach-app/
├── index.html    — Main app shell and HTML structure
├── style.css     — Full design system (dark athletic theme)
├── strava.js     — Strava API integration + data utilities
├── coach.js      — Claude AI prompting + streaming
├── app.js        — App logic, state, UI rendering
└── README.md     — This file
```

---

## Customisation

### Change the goal or race
Edit the radio buttons in `index.html` or modify `buildPlanPrompt()` in `coach.js`.

### Change the AI coaching style
Edit the `SYSTEM_PROMPT` in `coach.js`.

### Add more Strava metrics
Extend `buildRunSummary()` in `strava.js` to include elevation, heart rate zones, cadence etc.

---

## Built for

- University runners training for 5K/10K
- Athletes targeting the Procam Slam 2027/2028
- Anyone training with the Kenyan method

*Train like Iten. 🏃‍♂️*
