// ─────────────────────────────────────────
// coach.js — Claude AI coaching logic
// ─────────────────────────────────────────

const Coach = {
  API: 'https://api.anthropic.com/v1/messages',
  MODEL: 'claude-sonnet-4-20250514',

  SYSTEM_PROMPT: `You are a world-class Kenyan running coach — experienced, direct, warm, and deeply knowledgeable about the Kenyan training philosophy (high mileage, 80/20 polarised training, double days, fartlek, hill reps). Your athlete is training in Mettupalayam, Tamil Nadu, India, targeting university 5K/10K races and eventually the Procam Slam (2027-2028).

You speak with authority but also warmth. You use occasional Swahili words naturally (sawa, twende, mzuri, mchezaji, kazi nzuri). You reference real Kenyan training principles and sometimes mention Eliud Kipchoge, Kelvin Kiptum, and Iten training culture.

When analysing runs, you comment on:
- Pacing distribution (are easy runs truly easy?)
- Weekly volume and progression
- Training intensity balance
- Recovery patterns
- Specific improvements for 5K/10K performance

When generating training plans, you follow Kenyan principles:
- Phase 1: Base (easy mileage, double days, fartlek)
- Phase 2: Threshold (tempo, cruise intervals, hills)
- Phase 3: Sharpening (VO2max intervals, 200m/400m reps)
- Phase 4: Taper (reduce volume, sharpen speed)

Format your responses clearly with section headers using ### and use plain text bullet points. Be specific, not generic.`,

  // ── Stream a response into a DOM element ──
  async stream(messages, outputEl, onDone) {
    const apiKey = window.APP_STATE?.anthropicKey;
    if (!apiKey) {
      outputEl.innerHTML = '<div class="ai-content">⚠️ No Anthropic API key set. Go back to Setup.</div>';
      return;
    }

    outputEl.innerHTML = '<div class="ai-content ai-streaming" id="stream-target"></div>';
    const target = document.getElementById('stream-target');
    let fullText = '';

    try {
      const res = await fetch(this.API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.MODEL,
          max_tokens: 1500,
          system: this.SYSTEM_PROMPT,
          messages,
          stream: true
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `API error ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') break;
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
              fullText += parsed.delta.text;
              target.innerHTML = this.formatMarkdown(fullText);
            }
          } catch {}
        }
      }

      target.classList.remove('ai-streaming');
      if (onDone) onDone(fullText);

    } catch (err) {
      outputEl.innerHTML = `<div class="ai-content">❌ Error: ${err.message}</div>`;
    }
  },

  // ── Non-streaming (for chat) ──
  async ask(messages) {
    const apiKey = window.APP_STATE?.anthropicKey;
    if (!apiKey) throw new Error('No Anthropic API key');

    const res = await fetch(this.API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.MODEL,
        max_tokens: 800,
        system: this.SYSTEM_PROMPT,
        messages
      })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${res.status}`);
    }

    const data = await res.json();
    return data.content?.[0]?.text || '';
  },

  // ── Build analysis prompt ──
  buildAnalysisPrompt(runSummary, goal, weeksToRace) {
    return `Here is my Strava data from the last 90 days:

${runSummary}

My goal: ${goal}
Weeks until my target race: ${weeksToRace}

Please analyse my training in detail as my Kenyan coach. Cover:
1. Overall volume assessment
2. Intensity distribution (am I running easy days too hard?)
3. Key strengths in my current training
4. Key weaknesses or gaps
5. Top 3 specific changes I should make immediately

Be direct, specific, and reference my actual numbers.`;
  },

  // ── Build plan prompt ──
  buildPlanPrompt(runSummary, goal, weeksToRace) {
    const phases = Math.max(1, Math.floor(weeksToRace / 4));
    return `Here is my Strava data from the last 90 days:

${runSummary}

Goal: ${goal}
Weeks to race: ${weeksToRace}

Generate a detailed ${weeksToRace}-week Kenyan-method training plan for my ${goal} goal. Include:

1. Phase breakdown (Base → Threshold → Sharpening → Taper)
2. A sample week for each phase (Mon-Sun with specific sessions)
3. Weekly mileage targets per phase
4. Key workout descriptions (tempo pace, interval targets, long run pace)
5. Race-week protocol

Base the plan on my current fitness shown in the Strava data above. Be specific with paces and distances.`;
  },

  // ── Simple markdown → HTML ──
  formatMarkdown(text) {
    return text
      .replace(/###\s(.+)/g, '<h3>$1</h3>')
      .replace(/##\s(.+)/g, '<h3>$1</h3>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^---$/gm, '<hr>')
      .replace(/\n/g, '<br>');
  }
};
