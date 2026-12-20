(function () {
  "use strict";

  const RAW = window.SALES_DASHBOARD_DATA;
  if (!RAW || !RAW.sales) {
    document.body.innerHTML = "<p style='padding:24px;font-family:sans-serif'>Dataset missing: ensure data.js is next to index.html.</p>";
    return;
  }

  const PALETTE = ["#1B365D", "#0E7C7B", "#E07A5F", "#3D5A80", "#F2CC8F", "#4A6FA5"];
  const MONTH_LABELS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const custById = new Map(RAW.customers.map((c) => [c.CustomerID, c]));
  const prodById = new Map(RAW.products.map((p) => [p.ProductID, p]));

  const FACTS = RAW.sales.map((s) => {
    const c = custById.get(s.CustomerID);
    const p = prodById.get(s.ProductID);
    return {
      OrderID: s.OrderID,
      OrderDate: s.OrderDate,
      Year: s.Year,
      YearMonth: s.YearMonth,
      MonthNum: s.MonthNum,
      CustomerID: s.CustomerID,
      CustomerName: c ? c.CustomerName : s.CustomerID,
      Segment: c ? c.Segment : "",
      Region: c ? c.Region : "",
      City: c ? c.City : "",
      ProductID: s.ProductID,
      ProductName: p ? p.ProductName : s.ProductID,
      Category: p ? p.Category : "",
      SubCategory: p ? p.SubCategory : "",
      Channel: s.Channel,
      Quantity: s.Quantity,
      UnitPrice: s.UnitPrice,
      DiscountPct: s.DiscountPct,
      SalesAmount: s.SalesAmount,
      TotalCost: s.TotalCost,
      Profit: s.Profit,
    };
  });

  const state = {
    page: "overview",
    bookmark: "default",
    year: "all",
    region: "all",
    category: "all",
    channel: "all",
    segment: "all",
    customerId: null,
    productId: null,
    top5View: "both",
    showSales: true,
    showProfit: true,
    detailTab: "customers",
    search: "",
    sortKey: "sales",
    sortDir: "desc",
  };

  // Formatting helpers
  const fmtCurrency = (v) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v || 0);
  const fmtCurrencyExact = (v) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
  const fmtCompact = (v) => {
    const abs = Math.abs(v || 0);
    const sign = v < 0 ? "-" : "";
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
    return `${sign}$${abs.toFixed(0)}`;
  };
  const fmtInt = (v) => new Intl.NumberFormat("en-US").format(Math.round(v || 0));
  const fmtPct = (v, d = 1) => `${((v || 0) * 100).toFixed(d)}%`;
  const esc = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  // Tooltip controller
  const tooltip = document.getElementById("tooltip");
  function showTooltip(evt, title, rows) {
    const body = rows
      .map((r) => `<div class="tooltip-row"><span>${esc(r[0])}</span><strong class="tabular">${esc(r[1])}</strong></div>`)
      .join("");
    tooltip.innerHTML = `<div class="tooltip-title">${esc(title)}</div>${body}`;
    tooltip.classList.add("show");
    positionTooltip(evt);
  }
  function positionTooltip(evt) {
    const pad = 14;
    const rect = tooltip.getBoundingClientRect();
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    tooltip.style.left = `${Math.max(8, x)}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  }
  function hideTooltip() {
    tooltip.classList.remove("show");
  }

  // Filter helpers
  function matchesFilters(row, ignore = {}) {
    if (!ignore.year && state.year !== "all" && String(row.Year) !== state.year) return false;
    if (!ignore.region && state.region !== "all" && row.Region !== state.region) return false;
    if (!ignore.category && state.category !== "all" && row.Category !== state.category) return false;
    if (!ignore.channel && state.channel !== "all" && row.Channel !== state.channel) return false;
    if (!ignore.segment && state.segment !== "all" && row.Segment !== state.segment) return false;
    if (!ignore.customer && state.customerId && row.CustomerID !== state.customerId) return false;
    if (!ignore.product && state.productId && row.ProductID !== state.productId) return false;
    return true;
  }

  function getFiltered() {
    return FACTS.filter((r) => matchesFilters(r));
  }

  function sumBy(rows, fn) {
    let total = 0;
    for (let i = 0; i < rows.length; i++) total += fn(rows[i]);
    return total;
  }

  function groupCustomers(rows) {
    const map = new Map();
    for (const r of rows) {
      let item = map.get(r.CustomerID);
      if (!item) {
        item = {
          id: r.CustomerID,
          name: r.CustomerName,
          segment: r.Segment,
          region: r.Region,
          city: r.City,
          orders: 0,
          qty: 0,
          sales: 0,
          profit: 0,
        };
        map.set(r.CustomerID, item);
      }
      item.orders += 1;
      item.qty += r.Quantity;
      item.sales += r.SalesAmount;
      item.profit += r.Profit;
    }
    const arr = Array.from(map.values()).sort((a, b) => b.sales - a.sales);
    arr.forEach((x, idx) => {
      x.rank = idx + 1;
      x.margin = x.sales > 0 ? x.profit / x.sales : 0;
    });
    return arr;
  }

  function groupProducts(rows) {
    const map = new Map();
    for (const r of rows) {
      let item = map.get(r.ProductID);
      if (!item) {
        item = {
          id: r.ProductID,
          name: r.ProductName,
          category: r.Category,
          subCategory: r.SubCategory,
          orders: 0,
          qty: 0,
          sales: 0,
          profit: 0,
        };
        map.set(r.ProductID, item);
      }
      item.orders += 1;
      item.qty += r.Quantity;
      item.sales += r.SalesAmount;
      item.profit += r.Profit;
    }
    const arr = Array.from(map.values()).sort((a, b) => b.sales - a.sales);
    arr.forEach((x, idx) => {
      x.rank = idx + 1;
      x.margin = x.sales > 0 ? x.profit / x.sales : 0;
    });
    return arr;
  }

  function groupCategories(rows) {
    const map = new Map();
    for (const r of rows) {
      let item = map.get(r.Category);
      if (!item) {
        item = { category: r.Category, sales: 0, profit: 0, orders: 0 };
        map.set(r.Category, item);
      }
      item.sales += r.SalesAmount;
      item.profit += r.Profit;
      item.orders += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.sales - a.sales);
  }

  function groupMonths(rows) {
    const years = state.year === "all" ? [2024, 2025] : [Number(state.year)];
    const map = new Map();
    for (const y of years) {
      for (let m = 1; m <= 12; m++) {
        const key = `${y}-${String(m).padStart(2, "0")}`;
        map.set(key, { key, label: `${MONTH_LABELS[m]} '${String(y).slice(2)}`, sales: 0, profit: 0, orders: 0 });
      }
    }
    for (const r of rows) {
      const slot = map.get(r.YearMonth);
      if (slot) {
        slot.sales += r.SalesAmount;
        slot.profit += r.Profit;
        slot.orders += 1;
      }
    }
    return Array.from(map.values());
  }

  function computeYoY() {
    const base = FACTS.filter((r) => matchesFilters(r, { year: true }));
    const s2024 = sumBy(base.filter((r) => r.Year === 2024), (r) => r.SalesAmount);
    const s2025 = sumBy(base.filter((r) => r.Year === 2025), (r) => r.SalesAmount);
    const p2024 = sumBy(base.filter((r) => r.Year === 2024), (r) => r.Profit);
    const p2025 = sumBy(base.filter((r) => r.Year === 2025), (r) => r.Profit);
    return {
      s2024,
      s2025,
      salesYoY: s2024 > 0 ? (s2025 - s2024) / s2024 : null,
      profitYoY: p2024 > 0 ? (p2025 - p2024) / p2024 : null,
    };
  }

  // Populate slicer options once
  function populateSlicers() {
    const fill = (id, values) => {
      const sel = document.getElementById(id);
      const sorted = Array.from(new Set(values)).sort();
      for (const v of sorted) {
        const opt = document.createElement("option");
        opt.value = v;
        opt.textContent = v;
        sel.appendChild(opt);
      }
    };
    fill("slicerRegion", RAW.customers.map((c) => c.Region));
    fill("slicerCategory", RAW.products.map((p) => p.Category));
    fill("slicerChannel", RAW.sales.map((s) => s.Channel));
    fill("slicerSegment", RAW.customers.map((c) => c.Segment));
  }

  function syncSlicerControls() {
    document.getElementById("slicerYear").value = state.year;
    document.getElementById("slicerRegion").value = state.region;
    document.getElementById("slicerCategory").value = state.category;
    document.getElementById("slicerChannel").value = state.channel;
    document.getElementById("slicerSegment").value = state.segment;
  }

  function renderHeader(rows) {
    const yearTxt = state.year === "all" ? "All Years (2024–2025)" : state.year;
    const regionTxt = state.region === "all" ? "All Regions" : `${state.region} Region`;
    document.getElementById("reportTitle").textContent = `Sales Performance — ${yearTxt} | ${regionTxt}`;
    document.getElementById("reportSubtitle").textContent = `${fmtInt(rows.length)} matching orders · Modern Executive theme · Live cross-filtering & DAX metrics`;

    const chips = [];
    if (state.year !== "all") chips.push(["Year", state.year, () => (state.year = "all")]);
    if (state.region !== "all") chips.push(["Region", state.region, () => (state.region = "all")]);
    if (state.category !== "all") chips.push(["Category", state.category, () => (state.category = "all")]);
    if (state.channel !== "all") chips.push(["Channel", state.channel, () => (state.channel = "all")]);
    if (state.segment !== "all") chips.push(["Segment", state.segment, () => (state.segment = "all")]);
    if (state.customerId) {
      const c = custById.get(state.customerId);
      chips.push(["Customer", c ? c.CustomerName : state.customerId, () => (state.customerId = null)]);
    }
    if (state.productId) {
      const p = prodById.get(state.productId);
      chips.push(["Product", p ? p.ProductName : state.productId, () => (state.productId = null)]);
    }

    const wrap = document.getElementById("activeChips");
    wrap.innerHTML = "";
    for (const [k, v, clearFn] of chips) {
      const el = document.createElement("span");
      el.className = "chip";
      el.innerHTML = `${esc(k)}: ${esc(v)} <button type="button" aria-label="Remove ${esc(k)} filter">&times;</button>`;
      el.querySelector("button").addEventListener("click", () => {
        clearFn();
        state.bookmark = "";
        render();
      });
      wrap.appendChild(el);
    }
  }

  function renderKPIs(rows) {
    const totalSales = sumBy(rows, (r) => r.SalesAmount);
    const totalProfit = sumBy(rows, (r) => r.Profit);
    const margin = totalSales > 0 ? totalProfit / totalSales : 0;
    const distinctCust = new Set(rows.map((r) => r.CustomerID)).size;
    const distinctOrders = new Set(rows.map((r) => r.OrderID)).size;
    const aov = distinctOrders > 0 ? totalSales / distinctOrders : 0;
    const yoy = computeYoY();

    const yoyBadge = (val, labelPrefix) => {
      if (state.year === "2024") return `<span class="badge badge-navy">Base Year</span>`;
      if (val === null) return `<span class="badge badge-warn">No 2024 base</span>`;
      const cls = val >= 0 ? "badge-good" : "badge-bad";
      const sign = val >= 0 ? "+" : "";
      return `<span class="badge ${cls} tabular">${sign}${(val * 100).toFixed(1)}% ${labelPrefix}</span>`;
    };

    const marginBadge =
      margin >= 0.38
        ? `<span class="badge badge-good">Healthy</span>`
        : margin >= 0.3
        ? `<span class="badge badge-warn">Watch</span>`
        : `<span class="badge badge-bad">Low</span>`;

    const cards = [
      {
        label: "Total Sales",
        value: fmtCompact(totalSales),
        accent: "#1B365D",
        bg: "#E8EFF8",
        icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`,
        meta: `${yoyBadge(yoy.salesYoY, state.year === "all" ? "25 vs 24" : "YoY")} <span class="tabular">${fmtCurrency(totalSales)}</span>`,
      },
      {
        label: "Total Profit",
        value: fmtCompact(totalProfit),
        accent: "#0E7C7B",
        bg: "#E6F4F3",
        icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`,
        meta: `${yoyBadge(yoy.profitYoY, state.year === "all" ? "25 vs 24" : "YoY")} <span class="tabular">${fmtCurrency(totalProfit)}</span>`,
      },
      {
        label: "Profit Margin %",
        value: fmtPct(margin, 1),
        accent: "#3D5A80",
        bg: "#EAF0F7",
        icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="19" y1="5" x2="5" y2="19"></line><circle cx="6.5" cy="6.5" r="2.5"></circle><circle cx="17.5" cy="17.5" r="2.5"></circle></svg>`,
        meta: `${marginBadge} <span>Target: 38.0%</span>`,
      },
      {
        label: "Distinct Customers",
        value: fmtInt(distinctCust),
        accent: "#E07A5F",
        bg: "#FDEEE9",
        icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
        meta: `<span class="tabular">${distinctCust} of ${RAW.customers.length} active</span>`,
      },
      {
        label: "Distinct Orders",
        value: fmtInt(distinctOrders),
        accent: "#D97706",
        bg: "#FEF3C7",
        icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>`,
        meta: `<span class="tabular">Avg Order: ${fmtCurrency(aov)}</span>`,
      },
    ];

    document.getElementById("kpiGrid").innerHTML = cards
      .map(
        (c) => `
      <div class="kpi-card" style="--kpi-accent:${c.accent};--kpi-bg:${c.bg}">
        <div class="kpi-top">
          <span class="kpi-label">${esc(c.label)}</span>
          <span class="kpi-icon" aria-hidden="true">${c.icon}</span>
        </div>
        <div class="kpi-value tabular">${esc(c.value)}</div>
        <div class="kpi-meta">${c.meta}</div>
      </div>`
      )
      .join("");
  }

  function renderTrendChart(rows) {
    const container = document.getElementById("trendChart");
    if (!rows.length) {
      container.innerHTML = `<div class="empty-state">No matching orders for selected filters.</div>`;
      return;
    }

    const months = groupMonths(rows);
    const W = 740;
    const H = 262;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const cw = W - padL - padR;
    const ch = H - padT - padB;

    let maxVal = 100;
    for (const m of months) {
      if (state.showSales) maxVal = Math.max(maxVal, m.sales);
      if (state.showProfit) maxVal = Math.max(maxVal, m.profit);
    }
    const step = Math.pow(10, Math.floor(Math.log10(maxVal / 4)));
    const niceStep = Math.ceil(maxVal / 4 / step) * step;
    const yMax = niceStep * 4;

    const xOf = (i) => (months.length === 1 ? padL + cw / 2 : padL + (i / (months.length - 1)) * cw);
    const yOf = (v) => padT + ch - (v / yMax) * ch;

    let gridSvg = "";
    for (let t = 0; t <= 4; t++) {
      const val = t * niceStep;
      const y = yOf(val);
      gridSvg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${t === 0 ? "#CBD5E1" : "#E8EDF4"}" stroke-dasharray="${t === 0 ? "none" : "3,4"}" />`;
      gridSvg += `<text x="${padL - 9}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B" class="tabular">${fmtCompact(val)}</text>`;
    }

    const labelStep = months.length > 14 ? 3 : 1;
    let xLabelsSvg = "";
    months.forEach((m, i) => {
      if (i % labelStep === 0 || i === months.length - 1) {
        xLabelsSvg += `<text x="${xOf(i)}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#64748B">${esc(m.label)}</text>`;
      }
    });

    const buildLine = (key) => months.map((m, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(m[key]).toFixed(1)}`).join(" ");
    const buildArea = (key) => `${buildLine(key)} L${xOf(months.length - 1).toFixed(1)},${yOf(0).toFixed(1)} L${xOf(0).toFixed(1)},${yOf(0).toFixed(1)} Z`;

    let seriesSvg = "";
    if (state.showSales) {
      seriesSvg += `<path d="${buildArea("sales")}" fill="url(#salesGrad)" />`;
      seriesSvg += `<path d="${buildLine("sales")}" fill="none" stroke="#1B365D" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />`;
    }
    if (state.showProfit) {
      seriesSvg += `<path d="${buildArea("profit")}" fill="url(#profitGrad)" />`;
      seriesSvg += `<path d="${buildLine("profit")}" fill="none" stroke="#0E7C7B" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />`;
    }

    const bandW = months.length > 1 ? cw / (months.length - 1) : cw;
    const hitSvg = months
      .map(
        (m, i) => `
      <g class="trend-pt" data-idx="${i}">
        ${state.showSales ? `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(m.sales).toFixed(1)}" r="3.2" fill="#FFFFFF" stroke="#1B365D" stroke-width="2" />` : ""}
        ${state.showProfit ? `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(m.profit).toFixed(1)}" r="3" fill="#FFFFFF" stroke="#0E7C7B" stroke-width="2" />` : ""}
        <rect x="${Math.max(padL, xOf(i) - bandW / 2).toFixed(1)}" y="${padT}" width="${bandW.toFixed(1)}" height="${ch}" fill="transparent" style="cursor:crosshair" />
      </g>`
      )
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1B365D" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#1B365D" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0E7C7B" stop-opacity="0.18" />
            <stop offset="100%" stop-color="#0E7C7B" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridSvg}
        ${seriesSvg}
        <line id="trendGuide" x1="0" y1="${padT}" x2="0" y2="${padT + ch}" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3,3" opacity="0" />
        ${hitSvg}
        ${xLabelsSvg}
      </svg>`;

    const guide = container.querySelector("#trendGuide");
    container.querySelectorAll(".trend-pt").forEach((g) => {
      const m = months[Number(g.dataset.idx)];
      const gx = xOf(Number(g.dataset.idx));
      g.addEventListener("mouseenter", (evt) => {
        guide.setAttribute("x1", gx);
        guide.setAttribute("x2", gx);
        guide.setAttribute("opacity", "1");
        const margin = m.sales > 0 ? m.profit / m.sales : 0;
        showTooltip(evt, `${m.label} (${m.key})`, [
          ["Sales", fmtCurrencyExact(m.sales)],
          ["Profit", fmtCurrencyExact(m.profit)],
          ["Margin %", fmtPct(margin, 1)],
          ["Orders", fmtInt(m.orders)],
        ]);
      });
      g.addEventListener("mousemove", positionTooltip);
      g.addEventListener("mouseleave", () => {
        guide.setAttribute("opacity", "0");
        hideTooltip();
      });
    });
  }

  function renderCategoryDonut(rows) {
    const container = document.getElementById("categoryDonut");
    if (!rows.length) {
      container.innerHTML = `<div class="empty-state">No category data for selected filters.</div>`;
      return;
    }

    // Show all categories respecting other filters (so user can switch categories easily!)
    const catBase = FACTS.filter((r) => matchesFilters(r, { category: true }));
    const cats = groupCategories(catBase);
    const totalAllCats = sumBy(cats, (c) => c.sales);
    const activeTotal = sumBy(rows, (r) => r.SalesAmount);

    const cx = 95;
    const cy = 95;
    const r = 68;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const slices = cats
      .map((c, idx) => {
        const frac = totalAllCats > 0 ? c.sales / totalAllCats : 0;
        const len = frac * circumference;
        const color = PALETTE[idx % PALETTE.length];
        const dimmed = state.category !== "all" && state.category !== c.category;
        const svg = `<circle class="donut-slice" data-cat="${esc(c.category)}" cx="${cx}" cy="${cy}" r="${r}"
          fill="none" stroke="${color}" stroke-width="${state.category === c.category ? 29 : 25}"
          stroke-dasharray="${len.toFixed(2)} ${(circumference - len).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          opacity="${dimmed ? 0.28 : 1}" />`;
        offset += len;
        return svg;
      })
      .join("");

    const legendRows = cats
      .map((c, idx) => {
        const color = PALETTE[idx % PALETTE.length];
        const share = totalAllCats > 0 ? c.sales / totalAllCats : 0;
        const active = state.category === c.category;
        return `
        <div class="donut-legend-row ${active ? "active" : ""}" data-cat="${esc(c.category)}">
          <div class="donut-legend-left">
            <span class="swatch" style="background:${color};border-radius:50%"></span>
            <span>${esc(c.category)}</span>
          </div>
          <div class="donut-legend-right tabular">
            <strong>${fmtCompact(c.sales)}</strong>
            <span>${fmtPct(share, 1)}</span>
          </div>
        </div>`;
      })
      .join("");

    container.innerHTML = `
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 190 190">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#EEF2F7" stroke-width="25" />
          <g transform="rotate(-90 ${cx} ${cy})">${slices}</g>
          <text x="95" y="90" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748B">${state.category === "all" ? "Total Sales" : esc(state.category)}</text>
          <text x="95" y="110" text-anchor="middle" font-size="17" font-weight="700" fill="#1B365D" class="tabular">${fmtCompact(activeTotal)}</text>
        </svg>
      </div>
      <div class="donut-legend">${legendRows}</div>`;

    const toggleCat = (cat) => {
      state.category = state.category === cat ? "all" : cat;
      state.bookmark = "";
      render();
    };

    container.querySelectorAll("[data-cat]").forEach((el) => {
      const cat = el.dataset.cat;
      const obj = cats.find((c) => c.category === cat);
      el.addEventListener("click", () => toggleCat(cat));
      el.addEventListener("mouseenter", (evt) => {
        showTooltip(evt, cat, [
          ["Sales", fmtCurrencyExact(obj.sales)],
          ["Profit", fmtCurrencyExact(obj.profit)],
          ["Share", fmtPct(totalAllCats > 0 ? obj.sales / totalAllCats : 0, 1)],
          ["Orders", fmtInt(obj.orders)],
        ]);
      });
      el.addEventListener("mousemove", positionTooltip);
      el.addEventListener("mouseleave", hideTooltip);
    });
  }

  function renderTop5(rows) {
    const grid = document.getElementById("top5Grid");
    const custCard = document.getElementById("cardTop5Customers");
    const prodCard = document.getElementById("cardTop5Products");

    grid.classList.toggle("single-view", state.top5View !== "both");
    custCard.style.display = state.top5View === "products" ? "none" : "flex";
    prodCard.style.display = state.top5View === "customers" ? "none" : "flex";

    document.querySelectorAll("[data-top5view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.top5view === state.top5View);
    });

    const totalSales = sumBy(rows, (r) => r.SalesAmount);

    // Customers ranking (ignore customerId cross-filter so peer ranks stay visible!)
    const custRows = FACTS.filter((r) => matchesFilters(r, { customer: true }));
    const custTotal = sumBy(custRows, (r) => r.SalesAmount);
    const topCust = groupCustomers(custRows).slice(0, 5);
    const topCustSum = sumBy(topCust, (c) => c.sales);
    const maxCust = topCust.length ? topCust[0].sales : 1;

    document.getElementById("top5CustShare").textContent = `${fmtPct(custTotal > 0 ? topCustSum / custTotal : 0, 1)} of total`;
    document.getElementById("top5CustSub").textContent = `Combined Top 5: ${fmtCurrency(topCustSum)}`;
    const custList = document.getElementById("top5CustomersList");
    if (!topCust.length) {
      custList.innerHTML = `<div class="empty-state">No customers match current filters.</div>`;
    } else {
      custList.innerHTML = topCust
        .map(
          (c) => `
        <div class="rank-item ${c.rank === 1 ? "top1" : ""} ${state.customerId === c.id ? "selected" : ""}" data-cust="${esc(c.id)}">
          <div class="rank-row-top">
            <div class="rank-identity">
              <span class="rank-num tabular">#${c.rank}</span>
              <div style="min-width:0">
                <div class="rank-name">${esc(c.name)}</div>
                <div class="rank-sub">${esc(c.segment)} · ${esc(c.region)} · ${fmtInt(c.orders)} orders</div>
              </div>
            </div>
            <div class="rank-val-group tabular">
              <span class="rank-val">${fmtCurrencyExact(c.sales)}</span>
              <span class="rank-share">${fmtPct(custTotal > 0 ? c.sales / custTotal : 0, 1)}</span>
            </div>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${(c.sales / maxCust) * 100}%"></div></div>
        </div>`
        )
        .join("");
      custList.querySelectorAll("[data-cust]").forEach((el) => {
        const obj = topCust.find((c) => c.id === el.dataset.cust);
        el.addEventListener("click", () => {
          state.customerId = state.customerId === obj.id ? null : obj.id;
          state.bookmark = "";
          render();
        });
        el.addEventListener("mouseenter", (evt) => {
          showTooltip(evt, `#${obj.rank} ${obj.name}`, [
            ["Segment / Region", `${obj.segment} · ${obj.region}`],
            ["Sales", fmtCurrencyExact(obj.sales)],
            ["Profit", fmtCurrencyExact(obj.profit)],
            ["Margin %", fmtPct(obj.margin, 1)],
            ["Orders", fmtInt(obj.orders)],
          ]);
        });
        el.addEventListener("mousemove", positionTooltip);
        el.addEventListener("mouseleave", hideTooltip);
      });
    }

    // Products ranking (ignore productId cross-filter so peer ranks stay visible!)
    const prodRows = FACTS.filter((r) => matchesFilters(r, { product: true }));
    const prodTotal = sumBy(prodRows, (r) => r.SalesAmount);
    const topProd = groupProducts(prodRows).slice(0, 5);
    const topProdSum = sumBy(topProd, (p) => p.sales);
    const maxProd = topProd.length ? topProd[0].sales : 1;

    document.getElementById("top5ProdShare").textContent = `${fmtPct(prodTotal > 0 ? topProdSum / prodTotal : 0, 1)} of total`;
    document.getElementById("top5ProdSub").textContent = `Combined Top 5: ${fmtCurrency(topProdSum)}`;
    const prodList = document.getElementById("top5ProductsList");
    if (!topProd.length) {
      prodList.innerHTML = `<div class="empty-state">No products match current filters.</div>`;
    } else {
      prodList.innerHTML = topProd
        .map(
          (p) => `
        <div class="rank-item teal-bars ${p.rank === 1 ? "top1" : ""} ${state.productId === p.id ? "selected" : ""}" data-prod="${esc(p.id)}">
          <div class="rank-row-top">
            <div class="rank-identity">
              <span class="rank-num tabular">#${p.rank}</span>
              <div style="min-width:0">
                <div class="rank-name">${esc(p.name)}</div>
                <div class="rank-sub">${esc(p.category)} · ${esc(p.subCategory)} · ${fmtInt(p.qty)} units</div>
              </div>
            </div>
            <div class="rank-val-group tabular">
              <span class="rank-val" style="color:var(--teal)">${fmtCurrencyExact(p.sales)}</span>
              <span class="rank-share">${fmtPct(prodTotal > 0 ? p.sales / prodTotal : 0, 1)}</span>
            </div>
          </div>
          <div class="bar-track"><div class="bar-fill teal" style="width:${(p.sales / maxProd) * 100}%"></div></div>
        </div>`
        )
        .join("");
      prodList.querySelectorAll("[data-prod]").forEach((el) => {
        const obj = topProd.find((p) => p.id === el.dataset.prod);
        el.addEventListener("click", () => {
          state.productId = state.productId === obj.id ? null : obj.id;
          state.bookmark = "";
          render();
        });
        el.addEventListener("mouseenter", (evt) => {
          showTooltip(evt, `#${obj.rank} ${obj.name}`, [
            ["Category", `${obj.category} · ${obj.subCategory}`],
            ["Sales", fmtCurrencyExact(obj.sales)],
            ["Profit", fmtCurrencyExact(obj.profit)],
            ["Margin %", fmtPct(obj.margin, 1)],
            ["Units Sold", fmtInt(obj.qty)],
          ]);
        });
        el.addEventListener("mousemove", positionTooltip);
        el.addEventListener("mouseleave", hideTooltip);
      });
    }

    document.getElementById("top5Caption").textContent =
      `Top 5 Customers contribute ${fmtCurrency(topCustSum)} · Top 5 Products contribute ${fmtCurrency(topProdSum)} · Filtered Total: ${fmtCurrency(totalSales)}`;
  }

  function renderDAXGrid(rows) {
    const totalSales = sumBy(rows, (r) => r.SalesAmount);
    const totalCost = sumBy(rows, (r) => r.TotalCost);
    const totalProfit = sumBy(rows, (r) => r.Profit);
    const totalQty = sumBy(rows, (r) => r.Quantity);
    const margin = totalSales > 0 ? totalProfit / totalSales : 0;
    const distinctCust = new Set(rows.map((r) => r.CustomerID)).size;
    const distinctProd = new Set(rows.map((r) => r.ProductID)).size;
    const distinctOrders = new Set(rows.map((r) => r.OrderID)).size;
    const aov = distinctOrders > 0 ? totalSales / distinctOrders : 0;
    const highValueOrders = rows.filter((r) => r.SalesAmount >= 5000).length;
    const highProfitLines = rows.filter((r) => r.Profit >= 1000).length;
    const enterpriseSales = sumBy(rows.filter((r) => r.Segment === "Enterprise"), (r) => r.SalesAmount);
    const onlineSales = sumBy(rows.filter((r) => r.Channel === "Online Store"), (r) => r.SalesAmount);
    const allRegionRows = FACTS.filter((r) => matchesFilters(r, { region: true }));
    const allRegionSales = sumBy(allRegionRows, (r) => r.SalesAmount);
    const regionShare = allRegionSales > 0 ? totalSales / allRegionSales : 0;
    const top5CustSum = sumBy(groupCustomers(rows).slice(0, 5), (c) => c.sales);
    const top5Share = totalSales > 0 ? top5CustSum / totalSales : 0;
    const yoy = computeYoY();

    const measures = [
      ["Total Sales", "SUM", fmtCurrencyExact(totalSales), "SUM(SalesTable[SalesAmount])"],
      ["Total Cost", "SUM", fmtCurrencyExact(totalCost), "SUM(SalesTable[TotalCost])"],
      ["Total Profit", "SUM", fmtCurrencyExact(totalProfit), "SUM(SalesTable[Profit])"],
      ["Total Quantity", "SUM", fmtInt(totalQty), "SUM(SalesTable[Quantity])"],
      ["Profit Margin %", "DIVIDE", fmtPct(margin, 1), "DIVIDE([Total Profit], [Total Sales], 0)"],
      ["Distinct Customers", "DISTINCT", fmtInt(distinctCust), "COUNTROWS(DISTINCT(SalesTable[CustomerID]))"],
      ["Distinct Products", "DISTINCT", fmtInt(distinctProd), "COUNTROWS(DISTINCT(SalesTable[ProductID]))"],
      ["Distinct Orders", "DISTINCTCOUNT", fmtInt(distinctOrders), "DISTINCTCOUNT(SalesTable[OrderID])"],
      ["Avg Sales per Order", "DIVIDE", fmtCurrencyExact(aov), "DIVIDE([Total Sales], [Distinct Orders], 0)"],
      ["Total Line Items", "COUNTROWS", fmtInt(rows.length), "COUNTROWS(SalesTable)  // replaces ROWCOUNTX"],
      ["High Value Orders ($5K+)", "CALCULATE", fmtInt(highValueOrders), "CALCULATE(COUNTROWS(SalesTable), [SalesAmount] >= 5000)"],
      ["High Profit Lines (≥$1K)", "COUNTX", fmtInt(highProfitLines), "COUNTX(SalesTable, IF([Profit]>=1000, [OrderID]))"],
      ["Enterprise Sales", "CALCULATE", fmtCurrencyExact(enterpriseSales), "CALCULATE([Total Sales], Segment=\"Enterprise\")"],
      ["Online Store Sales", "CALCULATE", fmtCurrencyExact(onlineSales), "CALCULATE([Total Sales], Channel=\"Online Store\")"],
      ["% of All Regions Sales", "ALL", fmtPct(regionShare, 1), "DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Region)))"],
      ["Top 5 Customers Sales", "RANKX/TOPN", fmtCurrencyExact(top5CustSum), "CALCULATE([Total Sales], KEEPFILTERS(TOPN(5, ...)))"],
      ["Top 5 Share of Total %", "TOPN", fmtPct(top5Share, 1), "DIVIDE([Top 5 Customers Sales], [Total Sales], 0)"],
      ["Sales YoY % (25 vs 24)", "TIME INTEL", yoy.salesYoY === null ? "N/A" : `${yoy.salesYoY >= 0 ? "+" : ""}${(yoy.salesYoY * 100).toFixed(1)}%`, "DIVIDE([Sales] - SAMEPERIODLASTYEAR, SAMEPERIODLASTYEAR)"],
    ];

    document.getElementById("daxGrid").innerHTML = measures
      .map(
        ([name, tag, val, formula]) => `
      <div class="dax-card">
        <div class="dax-card-head">
          <span class="dax-name">${esc(name)}</span>
          <span class="dax-tag">${esc(tag)}</span>
        </div>
        <div class="dax-value tabular">${esc(val)}</div>
        <div class="dax-formula">${esc(formula)}</div>
      </div>`
      )
      .join("");
  }

  function renderDetailTable(rows) {
    document.querySelectorAll("[data-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === state.detailTab);
    });

    const q = state.search.trim().toLowerCase();
    let cols = [];
    let data = [];
    let maxBarVal = 1;

    if (state.detailTab === "customers") {
      data = groupCustomers(rows).filter(
        (c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.region.toLowerCase().includes(q) || c.segment.toLowerCase().includes(q)
      );
      maxBarVal = Math.max(1, ...data.map((d) => d.sales));
      cols = [
        { key: "rank", label: "Rank", num: true, render: (d) => `${d.rank <= 5 ? `<span class="badge badge-navy">#${d.rank}</span>` : `#${d.rank}`}` },
        { key: "id", label: "ID" },
        { key: "name", label: "Customer Name", render: (d) => `<strong>${esc(d.name)}</strong>${d.rank <= 5 ? ` <span class="badge badge-good">Top 5</span>` : ""}` },
        { key: "segment", label: "Segment" },
        { key: "region", label: "Region" },
        { key: "orders", label: "Orders", num: true, render: (d) => fmtInt(d.orders) },
        {
          key: "sales",
          label: "Total Sales",
          num: true,
          cls: "inline-bar-cell",
          render: (d) => `<div class="inline-bar-wrap"><span>${fmtCurrencyExact(d.sales)}</span><div class="inline-bar-track"><div class="inline-bar-fill" style="width:${(d.sales / maxBarVal) * 100}%"></div></div></div>`,
        },
        { key: "profit", label: "Total Profit", num: true, render: (d) => fmtCurrencyExact(d.profit) },
        { key: "margin", label: "Margin %", num: true, render: (d) => fmtPct(d.margin, 1) },
      ];
    } else if (state.detailTab === "products") {
      data = groupProducts(rows).filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.subCategory.toLowerCase().includes(q)
      );
      maxBarVal = Math.max(1, ...data.map((d) => d.sales));
      cols = [
        { key: "rank", label: "Rank", num: true, render: (d) => `${d.rank <= 5 ? `<span class="badge badge-good">#${d.rank}</span>` : `#${d.rank}`}` },
        { key: "id", label: "ID" },
        { key: "name", label: "Product Name", render: (d) => `<strong>${esc(d.name)}</strong>${d.rank <= 5 ? ` <span class="badge badge-navy">Top 5</span>` : ""}` },
        { key: "category", label: "Category" },
        { key: "subCategory", label: "Sub-Category" },
        { key: "qty", label: "Units", num: true, render: (d) => fmtInt(d.qty) },
        {
          key: "sales",
          label: "Total Sales",
          num: true,
          cls: "inline-bar-cell",
          render: (d) => `<div class="inline-bar-wrap"><span>${fmtCurrencyExact(d.sales)}</span><div class="inline-bar-track"><div class="inline-bar-fill" style="width:${(d.sales / maxBarVal) * 100}%"></div></div></div>`,
        },
        { key: "profit", label: "Total Profit", num: true, render: (d) => fmtCurrencyExact(d.profit) },
        { key: "margin", label: "Margin %", num: true, render: (d) => fmtPct(d.margin, 1) },
      ];
    } else {
      data = rows
        .map((r) => ({ ...r, margin: r.SalesAmount > 0 ? r.Profit / r.SalesAmount : 0 }))
        .filter(
          (r) =>
            !q ||
            r.OrderID.toLowerCase().includes(q) ||
            r.CustomerName.toLowerCase().includes(q) ||
            r.ProductName.toLowerCase().includes(q) ||
            r.Category.toLowerCase().includes(q) ||
            r.Channel.toLowerCase().includes(q)
        );
      cols = [
        { key: "OrderID", label: "Order ID" },
        { key: "OrderDate", label: "Date" },
        { key: "CustomerName", label: "Customer" },
        { key: "ProductName", label: "Product" },
        { key: "Category", label: "Category" },
        { key: "Channel", label: "Channel" },
        { key: "Quantity", label: "Qty", num: true, render: (d) => fmtInt(d.Quantity) },
        { key: "SalesAmount", label: "Sales", num: true, render: (d) => fmtCurrencyExact(d.SalesAmount) },
        { key: "Profit", label: "Profit", num: true, render: (d) => fmtCurrencyExact(d.Profit) },
      ];
    }

    const validKey = cols.some((c) => c.key === state.sortKey) ? state.sortKey : cols[0].key;
    state.sortKey = validKey;
    const mult = state.sortDir === "asc" ? 1 : -1;
    data.sort((a, b) => {
      const va = a[validKey];
      const vb = b[validKey];
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * mult;
      return String(va).localeCompare(String(vb)) * mult;
    });

    const displayRows = state.detailTab === "orders" ? data.slice(0, 120) : data;
    document.getElementById("tableCount").textContent =
      state.detailTab === "orders" && data.length > 120
        ? `Showing 120 of ${fmtInt(data.length)} orders`
        : `${fmtInt(data.length)} rows`;

    if (!displayRows.length) {
      document.getElementById("detailTableWrap").innerHTML = `<div class="empty-state">No records match your filters or search.</div>`;
      return;
    }

    const thead = cols
      .map((c) => {
        const arrow = c.key === state.sortKey ? (state.sortDir === "asc" ? " ▲" : " ▼") : "";
        return `<th class="${c.num ? "num" : ""}" data-sort="${esc(c.key)}">${esc(c.label)}${arrow}</th>`;
      })
      .join("");

    const tbody = displayRows
      .map(
        (d) =>
          `<tr>${cols
            .map((c) => `<td class="${c.num ? "num tabular" : ""} ${c.cls || ""}">${c.render ? c.render(d) : esc(d[c.key])}</td>`)
            .join("")}</tr>`
      )
      .join("");

    const wrap = document.getElementById("detailTableWrap");
    wrap.innerHTML = `<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`;
    wrap.querySelectorAll("th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const k = th.dataset.sort;
        if (state.sortKey === k) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else {
          state.sortKey = k;
          state.sortDir = "desc";
        }
        renderDetailTable(rows);
      });
    });
  }

  function applyBookmark(bm) {
    state.bookmark = bm;
    state.year = "all";
    state.region = "all";
    state.category = "all";
    state.channel = "all";
    state.segment = "all";
    state.customerId = null;
    state.productId = null;
    state.top5View = "both";

    if (bm === "y2025") {
      state.year = "2025";
      state.page = "overview";
    } else if (bm === "top5") {
      state.top5View = "customers";
      state.page = "overview";
    } else if (bm === "enterprise") {
      state.segment = "Enterprise";
      state.page = "overview";
    } else {
      state.page = "overview";
    }
    syncSlicerControls();
    render();
  }

  function exportFilteredCsv() {
    const rows = getFiltered();
    const headers = ["OrderID", "OrderDate", "CustomerID", "CustomerName", "Segment", "Region", "ProductID", "ProductName", "Category", "Channel", "Quantity", "SalesAmount", "TotalCost", "Profit"];
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [headers.join(",")];
    for (const r of rows) {
      lines.push(headers.map((h) => q(r[h])).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "filtered_sales_export.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function render() {
    const rows = getFiltered();

    document.querySelectorAll(".nav-btn[data-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === state.page);
    });
    document.querySelectorAll(".page-view").forEach((view) => {
      view.classList.toggle("active", view.id === `page-${state.page}`);
    });
    document.querySelectorAll(".bookmark-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.bookmark === state.bookmark);
    });

    document.getElementById("toggleSalesSeries").classList.toggle("off", !state.showSales);
    document.getElementById("toggleProfitSeries").classList.toggle("off", !state.showProfit);

    renderHeader(rows);
    renderKPIs(rows);
    renderTrendChart(rows);
    renderCategoryDonut(rows);
    renderTop5(rows);
    renderDAXGrid(rows);
    renderDetailTable(rows);
  }

  // Event wiring
  function bindEvents() {
    populateSlicers();

    document.querySelectorAll(".nav-btn[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.page = btn.dataset.page;
        render();
      });
    });

    document.querySelectorAll(".bookmark-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyBookmark(btn.dataset.bookmark));
    });

    const slicerMap = [
      ["slicerYear", "year"],
      ["slicerRegion", "region"],
      ["slicerCategory", "category"],
      ["slicerChannel", "channel"],
      ["slicerSegment", "segment"],
    ];
    for (const [elId, key] of slicerMap) {
      document.getElementById(elId).addEventListener("change", (e) => {
        state[key] = e.target.value;
        state.bookmark = "";
        render();
      });
    }

    document.getElementById("resetFiltersBtn").addEventListener("click", () => applyBookmark("default"));
    document.getElementById("exportCsvBtn").addEventListener("click", exportFilteredCsv);

    document.getElementById("toggleSalesSeries").addEventListener("click", () => {
      if (!state.showProfit && state.showSales) return;
      state.showSales = !state.showSales;
      render();
    });
    document.getElementById("toggleProfitSeries").addEventListener("click", () => {
      if (!state.showSales && state.showProfit) return;
      state.showProfit = !state.showProfit;
      render();
    });

    document.querySelectorAll("[data-top5view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.top5View = btn.dataset.top5view;
        render();
      });
    });

    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.detailTab = btn.dataset.tab;
        state.sortKey = state.detailTab === "orders" ? "OrderDate" : "sales";
        state.sortDir = "desc";
        renderDetailTable(getFiltered());
      });
    });

    document.getElementById("tableSearch").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderDetailTable(getFiltered());
    });
  }

  bindEvents();
  render();
})();
