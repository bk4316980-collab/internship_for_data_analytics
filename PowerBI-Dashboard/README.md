# Power BI Sales Dashboard Starter Kit

A ready-to-use starter project for building an interactive, executive-style **Sales Analysis Report & Dashboard** in **Microsoft Power BI Desktop**.

Everything is organized to walk cleanly from raw Excel data → star-schema data model → DAX measures → Top 5 rankings → bookmarks & buttons → polished visual design.

---

## Folder Structure

```text
PowerBI-Dashboard/
├── README.md                          # Overview & quick-start checklist
├── dashboard/                         # Finished interactive web dashboard (open offline!)
│   ├── index.html                     # Multi-page Executive Sales Dashboard UI
│   ├── styles.css                     # Modern Executive theme styling
│   ├── app.js                         # Charts, cross-filtering, bookmarks, live DAX engine
│   └── data.js                        # Embedded dataset generated from data/csv/*.csv
├── data/
│   ├── sample_sales_data.xlsx         # Multi-sheet Excel workbook (4 formatted tables)
│   └── csv/
│       ├── sales.csv                  # 500 sales transactions (Jan 2024 – Dec 2025)
│       ├── customers.csv              # 25 customers across 4 regions & 3 segments
│       ├── products.csv               # 15 products across 4 categories
│       └── calendar.csv               # 731-day Date table (2024–2025)
├── dax/
│   ├── dax_measures.md                # Full DAX guide (explanations + expected checks)
│   └── measures_copy_paste.dax        # Ready-to-copy DAX measure definitions
├── docs/
│   └── step_by_step_guide.md          # End-to-end tutorial (import to publish)
└── themes/
    └── modern_executive_theme.json    # Custom Power BI Desktop report theme
```

---

## Open the Finished Interactive Dashboard

Double-click [`dashboard/index.html`](./dashboard/index.html) in any browser — no server, install, or internet connection required.

It includes:
- **Overview Page:** 5 Executive KPI cards (with YoY badges), interactive Monthly Sales & Profit trend chart, clickable Category Donut cross-filter, **Top 5 Customers** & **Top 5 Products** ranked bar charts, **Bookmark Toggle Buttons** (`Side-by-Side` / `Top 5 Customers` / `Top 5 Products`), sidebar Bookmarks (`Default View`, `2025 Performance`, `Top 5 Customers Focus`, `Enterprise Segment`), **5 Slicers**, **Reset Filters**, and **Export Filtered CSV**
- **Details & DAX Page:** 18 live-evaluating DAX measure cards (`SUM`, `CALCULATE`, `DISTINCT`, `COUNTROWS`/`COUNTX`, `RANKX`, `TOPN`, `SAMEPERIODLASTYEAR`) plus searchable, sortable Customer, Product, and Order tables with inline sales data bars
- **Model & Guide Page:** Visual star-schema diagram and Power BI Desktop `.pbix` build checklist

---

## Build the Native `.pbix` in Power BI Desktop (10 Minutes)

1. Open **Power BI Desktop**.
2. Click **Get Data → Excel workbook** and select `data/sample_sales_data.xlsx`.
3. In the Navigator, check the **four blue table icons**: `SalesTable`, `CustomersTable`, `ProductsTable`, and `CalendarTable` (select the tables, not the raw sheet icons), then click **Transform Data** to verify types or **Load** directly.
4. Apply the visual theme: **View → Themes → Browse for themes** → choose `themes/modern_executive_theme.json`.
5. Follow `docs/step_by_step_guide.md` to wire the star schema, paste the DAX measures from `dax/measures_copy_paste.dax`, build the Top 5 Customers & Top 5 Products charts, and configure Bookmarks & Buttons.

---

## Topics Covered

- Importing structured Excel Tables into Power BI Desktop & cleaning in Power Query
- Star-schema data modeling & marking a dedicated Date table
- Core DAX functions: `SUM()`, `CALCULATE()`, `DISTINCT()`, `DISTINCTCOUNT()`, `RANKX()`, `TOPN()`, `KEEPFILTERS()`
- Clarification and working equivalents for `ROWCOUNTX` (`COUNTROWS()` and `COUNTX()` — DAX does not have a built-in `ROWCOUNTX` function)
- Finding **Top 5 Customers** and **Top 5 Products** dynamically (both via DAX and visual-level Top N filters)
- Interactive UX with **Bookmarks**, **Buttons**, and the **Selection Pane** (toggle views, page navigation, reset filters)
- Report vs. Dashboard best practices in Power BI
- Key highlights from the **Power BI Desktop August 2020** feature summary

---

## Dataset Sanity-Check Benchmarks

Use these unfiltered totals to confirm your import and `SUM()` measures are wired properly:

| Metric | Expected Unfiltered Value |
| --- | --- |
| Sales rows (`OrderLine` count) | `500` |
| Distinct Customers | `25` |
| Distinct Products | `15` |
| Total Sales (`SalesAmount`) | `$1,462,821.15` |
| Total Profit (`Profit`) | `$587,408.15` |
| Profit Margin % | `40.2%` |

**Top 5 Customers (by Sales, unfiltered):**
1. Apex Global Logistics — `$203,508.35`
2. Northwind Traders — `$169,460.45`
3. BluePeak Retail — `$164,048.15`
4. Solstice Health Systems — `$160,211.05`
5. Meridian Manufacturing — `$104,082.20`

**Top 5 Products (by Sales, unfiltered):**
1. ProBook Ultra 15 — `$352,223.85`
2. Boardroom LED Panel 65 — `$327,475.20`
3. VisionWide 34 Monitor — `$184,997.45`
4. Analytics Pro Annual License — `$151,656.00`
5. AeroRise Standing Desk — `$145,737.60`
