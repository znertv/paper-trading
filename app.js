(() => {
  "use strict";

  const COLORS = {
    a1: "#4c9fff",
    a2: "#e0b13a",
    bh1: "#8b949e",
    bh2: "#c08a3e",
    start: "rgba(242, 245, 248, 0.28)",
  };

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  let data = null;
  let tableView = "account1";
  let chart = null;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-");
    return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""} ${y}`;
  }

  function formatDayLabel(iso) {
    const [y, m, d] = iso.split("-");
    return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""}`;
  }

  function peso(n) {
    const sign = n < 0 ? "−" : "";
    return (
      sign +
      "₱" +
      Math.abs(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function pesoSigned(n) {
    if (n === 0) return "₱0.00";
    const sign = n > 0 ? "+" : "−";
    return (
      sign +
      "₱" +
      Math.abs(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function pct(n, digits = 1) {
    if (n === 0) return (0).toFixed(digits) + "%";
    const sign = n > 0 ? "+" : "−";
    return sign + Math.abs(n).toFixed(digits) + "%";
  }

  function usd(n) {
    const digits = n >= 10 ? 2 : 4;
    return (
      "$" +
      n.toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    );
  }

  function titleCase(raw) {
    return String(raw)
      .split(" ")
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(" ");
  }

  function tone(n) {
    if (n > 0) return "up";
    if (n < 0) return "down";
    return "flat";
  }

  function yScale(values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max(100, (max - min) * 0.2);
    const floor = Math.max(0, Math.floor((min - pad) / 100) * 100);
    let ceiling = Math.ceil((max + pad) / 100) * 100;
    if (ceiling <= floor) ceiling = floor + 100;
    return { floor, ceiling };
  }

  function showError(msg) {
    const el = document.getElementById("error");
    el.hidden = !msg;
    el.textContent = msg || "";
  }

  function renderHeadlines() {
    const h = data.headlines;
    const start = data.startCashPhp ?? 5000;
    const last = data.dailyRows[data.dailyRows.length - 1];

    const a1Signals = last
      ? `BTC ${esc(pct(last.account1.vsSmaPct))} vs 50-day MA (close ${esc(usd(last.account1.btcUsd))})`
      : "";
    const a2Signals = last
      ? last.account2.coins
          .map((c) => `${esc(c.symbol)} ${esc(pct(c.vsSmaPct))}`)
          .join(" · ") + " vs 50-day MA"
      : "";

    document.getElementById("asOf").textContent =
      `Day ${h.days} · as of ${formatDate(h.asOf)} (UTC close)`;

    document.getElementById("headlines").innerHTML = [
      accountCard("a1", "Account 1 — BTC-only", {
        equity: h.account1Equity,
        changePhp: h.account1ChangePhp,
        changePct: h.account1ChangePct,
        vsBh: h.account1VsBhPhp,
        bhEquity: h.account1BhEquity,
        start,
        dd: h.account1MaxDrawdownPct,
        position: h.account1Position,
        signals: a1Signals,
      }),
      accountCard("a2", "Account 2 — 4-coin basket", {
        equity: h.account2Equity,
        changePhp: h.account2ChangePhp,
        changePct: h.account2ChangePct,
        vsBh: h.account2VsBhPhp,
        bhEquity: h.account2BhEquity,
        start,
        dd: h.account2MaxDrawdownPct,
        position: h.account2Position,
        signals: a2Signals,
      }),
    ].join("");
  }

  function accountCard(cls, title, m) {
    return `<article class="card ${cls}">
      <div class="kicker"><span>${esc(title)}</span><span class="pos">${esc(titleCase(m.position))}</span></div>
      <div class="equity">${esc(peso(m.equity))}</div>
      <div class="metrics">
        <div class="metric">
          <span class="lbl">Change since start</span>
          <span class="val ${tone(m.changePhp)}">${esc(pesoSigned(m.changePhp))} (${esc(pct(m.changePct))})</span>
        </div>
        <div class="metric">
          <span class="lbl">vs buy-and-hold</span>
          <span class="val ${tone(m.vsBh)}">${esc(pesoSigned(m.vsBh))}</span>
        </div>
        <div class="metric">
          <span class="lbl">Buy-and-hold</span>
          <span class="val">${esc(peso(m.bhEquity))}</span>
        </div>
        <div class="metric">
          <span class="lbl">Max drawdown</span>
          <span class="val ${m.dd < 0 ? "down" : "flat"}">${esc(pct(m.dd))}</span>
        </div>
      </div>
      <p class="signals">${m.signals}</p>
    </article>`;
  }

  function chartCaption() {
    const rows = data.dailyRows;
    const start = data.startCashPhp ?? 5000;
    const last = rows[rows.length - 1];
    const overlap =
      last && last.account1.equity === last.account2.equity && last.account1.equity === start;
    let text = "In pesos, from a ₱5,000 start. Buy-and-hold day 1 includes the 0.30% entry cost.";
    if (overlap) {
      text = "In pesos, from a ₱5,000 start. Both strategy lines overlap at ₱5,000.";
    }
    document.getElementById("chartCaption").textContent = text;
  }

  function renderLegend() {
    const items = [
      ["BTC-only", COLORS.a1, "solid"],
      ["4-coin basket", COLORS.a2, "solid"],
      ["BTC buy-and-hold", COLORS.bh1, "dash"],
      ["4-coin buy-and-hold", COLORS.bh2, "dash"],
      ["₱5,000 start", COLORS.start, "dot"],
    ];
    document.getElementById("chartLegend").innerHTML = items
      .map(([label, color, style]) => {
        const cls = style === "solid" ? "" : ` class="${style}"`;
        const sw = style === "solid" ? ` style="background:${color}"` : ` style="--swatch:${color}"`;
        return `<li><i${cls}${sw}></i>${esc(label)}</li>`;
      })
      .join("");
  }

  function renderChart() {
    const rows = data.dailyRows;
    const start = data.startCashPhp ?? 5000;
    const labels = rows.map((r) => formatDayLabel(r.date));
    const series = {
      a1: rows.map((r) => r.account1.equity),
      a2: rows.map((r) => r.account2.equity),
      bh1: rows.map((r) => r.account1.bhEquity),
      bh2: rows.map((r) => r.account2.bhEquity),
      start: rows.map(() => start),
    };
    const scale = yScale([start, ...series.a1, ...series.a2, ...series.bh1, ...series.bh2]);

    if (typeof window.Chart === "function") {
      drawChartJs(labels, series, scale);
    } else {
      drawSvgChart(labels, series, scale);
    }
  }

  function drawChartJs(labels, series, scale) {
    const canvas = document.getElementById("equityChart");
    document.getElementById("svgChart").hidden = true;
    canvas.hidden = false;
    if (chart) chart.destroy();

    const common = {
      tension: 0,
      borderWidth: 2,
      pointRadius: labels.length <= 4 ? 5 : 3,
      pointHoverRadius: 6,
      fill: false,
    };

    chart = new Chart(canvas, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            ...common,
            label: "₱5,000 start",
            data: series.start,
            borderColor: COLORS.start,
            backgroundColor: COLORS.start,
            borderDash: [4, 4],
            borderWidth: 1.5,
            pointRadius: 0,
            pointHoverRadius: 0,
            order: 5,
          },
          {
            ...common,
            label: "BTC buy-and-hold",
            data: series.bh1,
            borderColor: COLORS.bh1,
            backgroundColor: COLORS.bh1,
            borderDash: [6, 4],
            pointStyle: "circle",
            order: 4,
          },
          {
            ...common,
            label: "4-coin buy-and-hold",
            data: series.bh2,
            borderColor: COLORS.bh2,
            backgroundColor: COLORS.bh2,
            borderDash: [6, 4],
            pointStyle: "rect",
            order: 3,
          },
          {
            ...common,
            label: "Account 2 — 4-coin basket",
            data: series.a2,
            borderColor: COLORS.a2,
            backgroundColor: COLORS.a2,
            pointStyle: "rectRot",
            borderWidth: 2.5,
            order: 2,
          },
          {
            ...common,
            label: "Account 1 — BTC-only",
            data: series.a1,
            borderColor: COLORS.a1,
            backgroundColor: COLORS.a1,
            pointStyle: "circle",
            borderWidth: 2.5,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${peso(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: { color: "#8b98a5", font: { size: 11 } },
            border: { color: "rgba(255,255,255,0.08)" },
          },
          y: {
            min: scale.floor,
            max: scale.ceiling,
            grid: { color: "rgba(255,255,255,0.05)" },
            border: { color: "rgba(255,255,255,0.08)" },
            ticks: {
              color: "#8b98a5",
              font: { size: 11 },
              callback: (v) => "₱" + Number(v).toLocaleString("en-US"),
            },
          },
        },
      },
    });
  }

  function drawSvgChart(labels, series, scale) {
    document.getElementById("equityChart").hidden = true;
    const host = document.getElementById("svgChart");
    host.hidden = false;
    const w = host.clientWidth || 358;
    const h = host.clientHeight || 230;
    const left = 52, right = 12, top = 8, bottom = 24;
    const iw = Math.max(1, w - left - right);
    const ih = Math.max(1, h - top - bottom);
    const n = labels.length;
    const xAt = (i) => left + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
    const yAt = (v) => top + ((scale.ceiling - v) / (scale.ceiling - scale.floor)) * ih;

    const ticks = 5;
    const grid = [];
    for (let i = 0; i <= ticks; i++) {
      const v = scale.floor + ((scale.ceiling - scale.floor) * i) / ticks;
      const y = yAt(v);
      grid.push(`<line x1="${left}" x2="${w - right}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,0.06)"/>
        <text x="${left - 6}" y="${y + 3}" fill="#8b98a5" font-size="10" text-anchor="end">₱${Math.round(v).toLocaleString("en-US")}</text>`);
    }

    function path(arr) {
      return arr.map((v, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
    }

    function dots(arr, color, shape) {
      return arr
        .map((v, i) => {
          const x = xAt(i), y = yAt(v);
          if (shape === "diamond") {
            const s = 4.5;
            return `<polygon points="${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}" fill="${color}"/>`;
          }
          if (shape === "square") {
            return `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${color}"/>`;
          }
          return `<circle cx="${x}" cy="${y}" r="4" fill="${color}"/>`;
        })
        .join("");
    }

    const xLabels = labels
      .map((lab, i) => `<text x="${xAt(i)}" y="${top + ih + 16}" fill="#8b98a5" font-size="11" text-anchor="middle">${esc(lab)}</text>`)
      .join("");

    host.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Equity line chart in pesos">
      ${grid.join("")}
      <path d="${path(series.start)}" fill="none" stroke="${COLORS.start}" stroke-width="1.5" stroke-dasharray="4 4"/>
      <path d="${path(series.bh1)}" fill="none" stroke="${COLORS.bh1}" stroke-width="2" stroke-dasharray="6 4"/>
      <path d="${path(series.bh2)}" fill="none" stroke="${COLORS.bh2}" stroke-width="2" stroke-dasharray="6 4"/>
      <path d="${path(series.a2)}" fill="none" stroke="${COLORS.a2}" stroke-width="2.5"/>
      <path d="${path(series.a1)}" fill="none" stroke="${COLORS.a1}" stroke-width="2.5"/>
      ${dots(series.bh1, COLORS.bh1, "circle")}
      ${dots(series.bh2, COLORS.bh2, "square")}
      ${dots(series.a2, COLORS.a2, "diamond")}
      ${dots(series.a1, COLORS.a1, "circle")}
      ${xLabels}
    </svg>`;
  }

  function renderDailyTable() {
    const rows = data.dailyRows;
    const key = tableView;
    const desktop = `<table class="desktop-only">
      <thead>
        <tr>
          <th>Day</th>
          <th>Date</th>
          <th class="num">Equity</th>
          <th class="num">Daily change</th>
          <th class="num">Buy-and-hold</th>
          <th class="num">BH change</th>
          <th>Position</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map((row) => {
            const a = row[key];
            return `<tr>
              <td>${row.day}</td>
              <td>${esc(formatDate(row.date))}</td>
              <td class="num">${esc(peso(a.equity))}</td>
              <td class="num ${tone(a.dailyChange)}">${esc(pesoSigned(a.dailyChange))}</td>
              <td class="num">${esc(peso(a.bhEquity))}</td>
              <td class="num ${tone(a.bhDailyChange)}">${esc(pesoSigned(a.bhDailyChange))}</td>
              <td>${esc(titleCase(a.position))}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;

    const mobile = `<div class="day-list mobile-only">
      ${rows
        .map((row) => {
          const a = row[key];
          return `<div class="day-row">
            <div class="when">Day ${row.day} · ${esc(formatDate(row.date))}</div>
            <div class="eq">${esc(peso(a.equity))}</div>
            <div class="pos-l">${esc(titleCase(a.position))}</div>
            <div class="eq ${tone(a.dailyChange)}">${esc(pesoSigned(a.dailyChange))}</div>
            <div class="sub">Buy-and-hold ${esc(peso(a.bhEquity))}
              <span class="${tone(a.bhDailyChange)}">${esc(pesoSigned(a.bhDailyChange))}</span>
            </div>
          </div>`;
        })
        .join("")}
    </div>`;

    document.getElementById("dailyTable").innerHTML = desktop + mobile;
  }

  function renderTrades() {
    const trades = data.trades || [];
    if (!trades.length) {
      document.getElementById("tradeLog").innerHTML = `<p class="caption">No trades logged yet.</p>`;
      return;
    }
    const desktop = `<table class="desktop-only">
      <thead>
        <tr>
          <th>Date</th>
          <th>Account</th>
          <th>Action</th>
          <th>Notes</th>
          <th class="num">Equity after</th>
        </tr>
      </thead>
      <tbody>
        ${trades
          .map(
            (t) => `<tr>
              <td>${esc(formatDate(t.date))}</td>
              <td>${esc(t.account)}</td>
              <td>${esc(t.action)}</td>
              <td class="notes">${esc(t.notes || "")}</td>
              <td class="num">${esc(peso(t.equityAfter))}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

    const mobile = `<div class="mobile-only">
      ${trades
        .map(
          (t) => `<article class="trade-card">
            <div class="meta">
              <span>${esc(formatDate(t.date))}</span>
              <span class="action">${esc(t.action)}</span>
              <span>${esc(t.account)}</span>
            </div>
            <div class="body">${esc(t.notes || "")}</div>
            <div class="after">Equity after ${esc(peso(t.equityAfter))}</div>
          </article>`
        )
        .join("")}
    </div>`;

    document.getElementById("tradeLog").innerHTML = desktop + mobile;
  }

  function render() {
    renderHeadlines();
    chartCaption();
    renderLegend();
    renderChart();
    renderDailyTable();
    renderTrades();
  }

  document.querySelectorAll(".segmented button").forEach((btn) => {
    btn.addEventListener("click", () => {
      tableView = btn.getAttribute("data-table");
      document.querySelectorAll(".segmented button").forEach((b) => {
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      renderDailyTable();
    });
  });

  async function load() {
    try {
      const res = await fetch(`data.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Could not load data.json (${res.status})`);
      data = await res.json();
      if (!data.headlines || !Array.isArray(data.dailyRows)) {
        throw new Error("data.json is missing headlines or dailyRows");
      }
      showError("");
      render();
    } catch (err) {
      showError("The dashboard could not load its latest numbers. Try refreshing the page.");
      console.error(err);
    }
  }

  load();
})();
