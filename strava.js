// ─────────────────────────────────────────
// strava.js — Strava API integration
// ─────────────────────────────────────────

const Strava = {
  BASE: 'https://www.strava.com/api/v3',

  async getActivities(token, perPage = 30, page = 1) {
    const before = Math.floor(Date.now() / 1000);
    const after  = before - (90 * 24 * 60 * 60); // last 90 days

    const res = await fetch(
      `${this.BASE}/athlete/activities?before=${before}&after=${after}&per_page=${perPage}&page=${page}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Strava error ${res.status}`);
    }
    return res.json();
  },

  async getAthlete(token) {
    const res = await fetch(`${this.BASE}/athlete`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Could not fetch athlete profile');
    return res.json();
  },

  // Filter only runs
  filterRuns(activities) {
    return activities.filter(a =>
      a.type === 'Run' || a.sport_type === 'Run' || a.sport_type === 'TrailRun'
    );
  },

  // Format pace from seconds per metre → min:sec /km
  formatPace(metersPerSecond) {
    if (!metersPerSecond || metersPerSecond === 0) return '—';
    const secPerKm = 1000 / metersPerSecond;
    const mins = Math.floor(secPerKm / 60);
    const secs = Math.round(secPerKm % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  },

  // Format distance m → km
  formatDistance(meters) {
    return (meters / 1000).toFixed(2);
  },

  // Format elapsed time s → HH:MM:SS or MM:SS
  formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    return `${m}:${s.toString().padStart(2,'0')}`;
  },

  // Classify a run effort
  classifyRun(run) {
    const km = run.distance / 1000;
    const paceSec = run.average_speed > 0 ? 1000 / run.average_speed : 999;

    if (km >= 15) return { label: 'Long', cls: 'badge-long' };
    if (paceSec < 270) return { label: 'Hard', cls: 'badge-hard' }; // <4:30/km
    if (paceSec < 320) return { label: 'Tempo', cls: 'badge-tempo' }; // <5:20/km
    return { label: 'Easy', cls: 'badge-easy' };
  },

  // Compute summary stats from run array
  computeStats(runs) {
    if (!runs.length) return { totalRuns: 0, totalKm: 0, avgPace: '—', weeklyKm: 0 };

    const totalKm = runs.reduce((s, r) => s + r.distance, 0) / 1000;

    const weighted = runs.reduce((s, r) => s + (r.average_speed * r.distance), 0);
    const totalDist = runs.reduce((s, r) => s + r.distance, 0);
    const avgSpeed = totalDist > 0 ? weighted / totalDist : 0;

    // Weekly avg: spread over 90 days = ~12.86 weeks
    const weeklyKm = totalKm / 12.86;

    return {
      totalRuns: runs.length,
      totalKm: totalKm.toFixed(1),
      avgPace: this.formatPace(avgSpeed),
      weeklyKm: weeklyKm.toFixed(1)
    };
  },

  // Build a compact text summary of runs for the AI
  buildRunSummary(runs) {
    if (!runs.length) return 'No runs found in the last 90 days.';

    const stats = this.computeStats(runs);
    const lines = runs.slice(0, 20).map(r => {
      const km    = (r.distance / 1000).toFixed(2);
      const pace  = this.formatPace(r.average_speed);
      const date  = new Date(r.start_date_local).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const type  = this.classifyRun(r).label;
      const hr    = r.average_heartrate ? ` | HR ${Math.round(r.average_heartrate)}bpm` : '';
      return `• ${date} — ${km}km @ ${pace}/km [${type}]${hr}`;
    });

    return `ATHLETE STRAVA SUMMARY (last 90 days)
Total runs: ${stats.totalRuns}
Total distance: ${stats.totalKm} km
Average pace: ${stats.avgPace} /km
Weekly average: ${stats.weeklyKm} km/week

RECENT RUNS:
${lines.join('\n')}`;
  },

  // ── DEMO DATA (when no Strava token) ──
  demoRuns() {
    const now = Date.now();
    const day = 86400000;
    return [
      { id: 1, name: 'Morning Easy Run', distance: 8200, elapsed_time: 3200, average_speed: 2.56, start_date_local: new Date(now - day).toISOString(), average_heartrate: 142 },
      { id: 2, name: 'Bhavani Riverside Tempo', distance: 7000, elapsed_time: 2200, average_speed: 3.18, start_date_local: new Date(now - 3*day).toISOString(), average_heartrate: 168 },
      { id: 3, name: 'Sunday Long Run', distance: 16500, elapsed_time: 6480, average_speed: 2.55, start_date_local: new Date(now - 5*day).toISOString(), average_heartrate: 148 },
      { id: 4, name: 'Interval Session', distance: 10000, elapsed_time: 2900, average_speed: 3.45, start_date_local: new Date(now - 7*day).toISOString(), average_heartrate: 175 },
      { id: 5, name: 'Easy Double', distance: 5100, elapsed_time: 2100, average_speed: 2.43, start_date_local: new Date(now - 8*day).toISOString(), average_heartrate: 138 },
      { id: 6, name: 'Karamadai Road Easy', distance: 10200, elapsed_time: 4050, average_speed: 2.52, start_date_local: new Date(now - 10*day).toISOString(), average_heartrate: 145 },
      { id: 7, name: 'Fartlek on Trails', distance: 9000, elapsed_time: 3100, average_speed: 2.90, start_date_local: new Date(now - 12*day).toISOString(), average_heartrate: 158 },
      { id: 8, name: 'Long Run 18km', distance: 18000, elapsed_time: 7200, average_speed: 2.50, start_date_local: new Date(now - 14*day).toISOString(), average_heartrate: 150 },
    ];
  }
};
