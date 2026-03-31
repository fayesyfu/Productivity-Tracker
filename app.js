/* ========================================================
   Productivity Tracker – app.js
   All data stored in localStorage. No server needed.
   ======================================================== */

(function () {
  'use strict';

  // ── Default categories & quotas ──
  // dailyHours: the actual daily target the user wants to see/track
  // weeklyHours: the weekly total target
  // dailyHours does NOT have to equal weeklyHours/7 (e.g. Professional = 7h/day × 5 workdays = 35h/wk)
  const DEFAULT_QUOTAS = {
    personal:     { label: 'Personal Growth',      weeklyHours: 14, dailyHours: 2,    color: '#818cf8', emoji: '📚' },
    professional: { label: 'Professional',          weeklyHours: 35, dailyHours: 7,    color: '#22c55e', emoji: '💼' },
    social:       { label: 'Social Relationships',  weeklyHours: 10, dailyHours: 1.43, color: '#f97316', emoji: '🤝' },
    wellness:     { label: 'Wellness',              weeklyHours: 4,  dailyHours: 0.57, color: '#ec4899', emoji: '🧘' },
  };

  // ── State ──
  let quotas = loadJSON('pt_quotas') || JSON.parse(JSON.stringify(DEFAULT_QUOTAS));
  // Migration: fix professional dailyHours if it was auto-calculated as 5 (35/7)
  if (quotas.professional && quotas.professional.dailyHours === 5) {
    quotas.professional.dailyHours = 7;
    saveJSON('pt_quotas', quotas);
  }
  let dailyLogs = loadJSON('pt_daily') || {};  // { "2026-03-31": { personal: 2, professional: 5, ... } }
  let currentTab = 'daily';
  let viewDate = todayStr();
  let chartInstance = null;
  let chartPeriod = 'daily'; // daily | weekly | quarterly

  // ── Helpers ──
  function todayStr() { return fmtDate(new Date()); }
  function fmtDate(d) {
    // Use local date, NOT UTC (toISOString uses UTC which causes timezone bugs)
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function dayOfWeek(s) { return parseDate(s).getDay(); } // 0=Sun
  function loadJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
  function saveJSON(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function saveLogs() { saveJSON('pt_daily', dailyLogs); }
  function saveQuotas() { saveJSON('pt_quotas', quotas); recalcDailyHours(); }
  function recalcDailyHours() {
    // Only recalc if dailyHours was not explicitly set by the user
    // We keep dailyHours as-is; it's independently editable in settings
  }
  function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); }
  function getMonday(s) {
    const d = parseDate(s);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return fmtDate(d);
  }
  function getWeekDays(monday) {
    const days = [];
    for (let i = 0; i < 7; i++) days.push(addDays(monday, i));
    return days;
  }
  function getQuarterWeeks(dateStr) {
    // Get current quarter start
    const d = parseDate(dateStr);
    const qMonth = Math.floor(d.getMonth() / 3) * 3;
    const qStart = new Date(d.getFullYear(), qMonth, 1);
    const qEnd = new Date(d.getFullYear(), qMonth + 3, 0);
    const weeks = [];
    let cur = new Date(qStart);
    // Find first Monday
    while (cur.getDay() !== 1) cur.setDate(cur.getDate() + 1);
    while (cur <= qEnd) {
      weeks.push(fmtDate(cur));
      cur.setDate(cur.getDate() + 7);
    }
    return weeks;
  }
  function getDayLog(d) { return dailyLogs[d] || {}; }
  function setDayLog(d, cat, val) {
    if (!dailyLogs[d]) dailyLogs[d] = {};
    dailyLogs[d][cat] = val;
    saveLogs();
  }
  function weekTotal(monday, cat) {
    return getWeekDays(monday).reduce((s, d) => s + (getDayLog(d)[cat] || 0), 0);
  }
  function weekScore(monday, cat) {
    const total = weekTotal(monday, cat);
    const target = quotas[cat].weeklyHours;
    return target > 0 ? total / target : 0;
  }
  function weekOverallScore(monday) {
    const cats = Object.keys(quotas);
    const scores = cats.map(c => weekScore(monday, c));
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  }
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2000);
  }

  // ── Render ──
  function render() {
    document.getElementById('view-daily').classList.toggle('active', currentTab === 'daily');
    document.getElementById('view-weekly').classList.toggle('active', currentTab === 'weekly');
    document.getElementById('view-charts').classList.toggle('active', currentTab === 'charts');
    document.getElementById('view-settings').classList.toggle('active', currentTab === 'settings');

    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === currentTab));

    if (currentTab === 'daily') renderDaily();
    else if (currentTab === 'weekly') renderWeekly();
    else if (currentTab === 'charts') renderCharts();
    else if (currentTab === 'settings') renderSettings();
  }

  // ── Daily View ──
  function renderDaily() {
    const container = document.getElementById('daily-cats');
    const dayLog = getDayLog(viewDate);
    const dayName = parseDate(viewDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    document.getElementById('daily-date-label').textContent = dayName;

    // Total hours today
    const totalToday = Object.keys(quotas).reduce((s, c) => s + (dayLog[c] || 0), 0);
    const totalTarget = Object.keys(quotas).reduce((s, c) => s + quotas[c].dailyHours, 0);
    document.getElementById('daily-total').textContent = `${totalToday.toFixed(1)} / ${totalTarget.toFixed(1)}h today`;

    container.innerHTML = Object.keys(quotas).map(key => {
      const q = quotas[key];
      const val = dayLog[key] || 0;
      const pct = q.dailyHours > 0 ? Math.min(val / q.dailyHours, 1.5) : 0;
      const barWidth = Math.min(pct * 100, 100);
      return `
        <div class="cat-row">
          <div class="cat-dot" style="background:${q.color}"></div>
          <div class="cat-info">
            <div class="cat-name">${q.emoji} ${q.label}</div>
            <div class="cat-target">Target: ${q.dailyHours.toFixed(1)}h/day · ${q.weeklyHours}h/wk</div>
            <div style="margin-top:6px;height:4px;background:var(--surface2);border-radius:2px;overflow:hidden">
              <div style="height:100%;width:${barWidth}%;background:${q.color};border-radius:2px;transition:width 0.3s"></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:4px">
            <input type="number" class="cat-input" data-cat="${key}" value="${val || ''}"
              min="0" max="24" step="0.25" placeholder="0" inputmode="decimal">
            <span class="cat-unit">h</span>
          </div>
        </div>`;
    }).join('');

    // Attach input listeners
    container.querySelectorAll('.cat-input').forEach(input => {
      input.addEventListener('change', e => {
        const cat = e.target.dataset.cat;
        const val = parseFloat(e.target.value) || 0;
        setDayLog(viewDate, cat, val);
        renderDaily();
        toast('Saved ✓');
      });
    });
  }

  // ── Weekly View ──
  function renderWeekly() {
    const monday = getMonday(viewDate);
    const sunday = addDays(monday, 6);
    const mLabel = parseDate(monday).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const sLabel = parseDate(sunday).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    document.getElementById('weekly-date-label').textContent = `${mLabel} – ${sLabel}`;

    // Overall score
    const overall = weekOverallScore(monday);
    const overallEl = document.getElementById('weekly-overall');
    const scoreColor = overall >= 1 ? 'var(--green)' : overall >= 0.7 ? 'var(--yellow)' : 'var(--red)';
    overallEl.innerHTML = `
      <div>
        <div class="big-score" style="color:${scoreColor}">${(overall * 100).toFixed(0)}%</div>
        <div class="big-label">Overall Score</div>
      </div>`;

    // Category rings
    const grid = document.getElementById('weekly-grid');
    const circumference = 2 * Math.PI * 38;
    grid.innerHTML = Object.keys(quotas).map(key => {
      const q = quotas[key];
      const score = weekScore(monday, key);
      const total = weekTotal(monday, key);
      const pct = Math.min(score, 1);
      const offset = circumference * (1 - pct);
      const color = score >= 1 ? 'var(--green)' : score >= 0.7 ? q.color : 'var(--red)';
      return `
        <div class="score-card">
          <div class="ring-wrap">
            <svg viewBox="0 0 84 84">
              <circle class="ring-bg" cx="42" cy="42" r="38"/>
              <circle class="ring-fg" cx="42" cy="42" r="38"
                stroke="${color}"
                stroke-dasharray="${circumference}"
                stroke-dashoffset="${offset}"/>
            </svg>
            <div class="ring-label">
              <span class="ring-pct" style="color:${color}">${(score * 100).toFixed(0)}%</span>
              <span class="ring-sub">${total.toFixed(1)}/${q.weeklyHours}h</span>
            </div>
          </div>
          <div class="score-name">${q.emoji} ${q.label}</div>
        </div>`;
    }).join('');

    // Day-by-day breakdown
    const breakdown = document.getElementById('weekly-breakdown');
    const days = getWeekDays(monday);
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    breakdown.innerHTML = `
      <div style="overflow-x:auto">
        <table style="width:100%;font-size:0.78rem;border-collapse:collapse">
          <thead>
            <tr style="color:var(--text2)">
              <th style="text-align:left;padding:8px 4px">Category</th>
              ${dayNames.map(d => `<th style="padding:8px 4px;text-align:center">${d}</th>`).join('')}
              <th style="padding:8px 4px;text-align:center">Total</th>
            </tr>
          </thead>
          <tbody>
            ${Object.keys(quotas).map(key => {
              const q = quotas[key];
              return `<tr>
                <td style="padding:6px 4px;white-space:nowrap">${q.emoji} ${q.label.split(' ')[0]}</td>
                ${days.map(d => {
                  const v = getDayLog(d)[key] || 0;
                  return `<td style="text-align:center;padding:6px 4px;color:${v > 0 ? q.color : 'var(--text2)'}">${v > 0 ? v : '–'}</td>`;
                }).join('')}
                <td style="text-align:center;padding:6px 4px;font-weight:700">${weekTotal(monday, key).toFixed(1)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  // ── Charts View ──
  function renderCharts() {
    // Period tabs
    document.querySelectorAll('.chart-period-tab').forEach(t =>
      t.classList.toggle('active', t.dataset.period === chartPeriod)
    );

    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

    const ctx = document.getElementById('mainChart').getContext('2d');
    let labels, datasets;

    if (chartPeriod === 'daily') {
      // Last 14 days
      const days = [];
      for (let i = 13; i >= 0; i--) days.push(addDays(todayStr(), -i));
      labels = days.map(d => parseDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      datasets = Object.keys(quotas).map(key => ({
        label: quotas[key].label,
        data: days.map(d => getDayLog(d)[key] || 0),
        borderColor: quotas[key].color,
        backgroundColor: quotas[key].color + '20',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
        fill: false,
      }));
      // Add total line
      datasets.push({
        label: 'Total',
        data: days.map(d => {
          const log = getDayLog(d);
          return Object.keys(quotas).reduce((s, c) => s + (log[c] || 0), 0);
        }),
        borderColor: '#fff',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 2,
        tension: 0.3,
        fill: false,
      });
    } else if (chartPeriod === 'weekly') {
      // Last 12 weeks
      const weeks = [];
      const thisMonday = getMonday(todayStr());
      for (let i = 11; i >= 0; i--) weeks.push(addDays(thisMonday, -i * 7));
      labels = weeks.map(m => parseDate(m).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      datasets = Object.keys(quotas).map(key => ({
        label: quotas[key].label,
        data: weeks.map(m => +(weekScore(m, key) * 100).toFixed(0)),
        borderColor: quotas[key].color,
        backgroundColor: quotas[key].color + '20',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
        fill: false,
      }));
      // Add overall score
      datasets.push({
        label: 'Overall',
        data: weeks.map(m => +(weekOverallScore(m) * 100).toFixed(0)),
        borderColor: '#fff',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 2,
        tension: 0.3,
        fill: false,
      });
    } else {
      // Quarterly – weekly scores in current quarter
      const qWeeks = getQuarterWeeks(viewDate);
      labels = qWeeks.map(m => parseDate(m).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      datasets = Object.keys(quotas).map(key => ({
        label: quotas[key].label,
        data: qWeeks.map(m => +(weekScore(m, key) * 100).toFixed(0)),
        borderColor: quotas[key].color,
        backgroundColor: quotas[key].color + '20',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
        fill: false,
      }));
      datasets.push({
        label: 'Overall',
        data: qWeeks.map(m => +(weekOverallScore(m) * 100).toFixed(0)),
        borderColor: '#fff',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 2,
        tension: 0.3,
        fill: false,
      });
    }

    const yLabel = chartPeriod === 'daily' ? 'Hours' : 'Score %';

    chartInstance = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', usePointStyle: true, pointStyle: 'circle', padding: 12, font: { size: 11 } }
          },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#e2e8f0',
            bodyColor: '#e2e8f0',
            borderColor: '#334155',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#94a3b8', font: { size: 10 }, maxRotation: 45 }
          },
          y: {
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#94a3b8', font: { size: 10 } },
            title: { display: true, text: yLabel, color: '#94a3b8' },
            beginAtZero: true,
            ...(chartPeriod !== 'daily' ? { suggestedMax: 120 } : {})
          }
        }
      }
    });
  }

  // ── Settings View ──
  function renderSettings() {
    const container = document.getElementById('settings-quotas');
    let totalWeekly = 0;
    container.innerHTML = Object.keys(quotas).map(key => {
      const q = quotas[key];
      totalWeekly += q.weeklyHours;
      return `
        <div class="quota-row" style="flex-wrap:wrap">
          <div class="cat-dot" style="background:${q.color}"></div>
          <div class="cat-info" style="flex:1;min-width:120px">
            <div class="cat-name">${q.emoji} ${q.label}</div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="quota-input" data-cat="${key}" data-field="daily"
                value="${q.dailyHours}" min="0" max="24" step="0.25" inputmode="decimal">
              <span class="cat-unit">h/day</span>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="quota-input" data-cat="${key}" data-field="weekly"
                value="${q.weeklyHours}" min="0" max="63" step="0.5" inputmode="decimal">
              <span class="cat-unit">h/wk</span>
            </div>
          </div>
        </div>`;
    }).join('');

    document.getElementById('settings-total').innerHTML =
      `Total: <strong>${totalWeekly}h</strong> / 63h per week`;

    container.querySelectorAll('.quota-input').forEach(input => {
      input.addEventListener('change', e => {
        const cat = e.target.dataset.cat;
        const field = e.target.dataset.field;
        const val = parseFloat(e.target.value) || 0;
        if (field === 'weekly') {
          quotas[cat].weeklyHours = val;
        } else {
          quotas[cat].dailyHours = val;
        }
        saveQuotas();
        renderSettings();
        toast('Quota updated ✓');
      });
    });
  }

  // ── Export / Import ──
  function exportData() {
    const data = { quotas, dailyLogs, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `productivity-tracker-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Data exported ✓');
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.quotas) { quotas = data.quotas; saveQuotas(); }
          if (data.dailyLogs) { dailyLogs = data.dailyLogs; saveLogs(); }
          toast('Data imported ✓');
          render();
        } catch { toast('Invalid file ✗'); }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  function clearAllData() {
    if (!confirm('Are you sure? This will delete ALL your tracking data.')) return;
    if (!confirm('Really sure? This cannot be undone.')) return;
    localStorage.removeItem('pt_quotas');
    localStorage.removeItem('pt_daily');
    quotas = JSON.parse(JSON.stringify(DEFAULT_QUOTAS));
    dailyLogs = {};
    toast('All data cleared');
    render();
  }

  // ── Init ──
  function init() {
    // Tab switching
    document.querySelectorAll('.tab').forEach(t => {
      t.addEventListener('click', () => {
        currentTab = t.dataset.tab;
        render();
      });
    });

    // Date navigation – Daily
    document.getElementById('daily-prev').addEventListener('click', () => { viewDate = addDays(viewDate, -1); render(); });
    document.getElementById('daily-next').addEventListener('click', () => { viewDate = addDays(viewDate, 1); render(); });
    document.getElementById('daily-today').addEventListener('click', () => { viewDate = todayStr(); render(); });

    // Date navigation – Weekly
    document.getElementById('weekly-prev').addEventListener('click', () => { viewDate = addDays(viewDate, -7); render(); });
    document.getElementById('weekly-next').addEventListener('click', () => { viewDate = addDays(viewDate, 7); render(); });

    // Chart period tabs
    document.querySelectorAll('.chart-period-tab').forEach(t => {
      t.addEventListener('click', () => {
        chartPeriod = t.dataset.period;
        renderCharts();
      });
    });

    // Settings actions
    document.getElementById('btn-export').addEventListener('click', exportData);
    document.getElementById('btn-import').addEventListener('click', importData);
    document.getElementById('btn-clear').addEventListener('click', clearAllData);

    // Settings tab from icon
    document.getElementById('btn-settings').addEventListener('click', () => {
      currentTab = 'settings';
      render();
    });

    // PWA install
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    recalcDailyHours();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
