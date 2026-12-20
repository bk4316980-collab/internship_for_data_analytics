# Step-by-Step Guide: Building an Interactive Power BI Sales Dashboard

This end-to-end walkthrough matches every topic in your checklist using the sample workbook in `../data/sample_sales_data.xlsx`.

---

## Step 1: Import Data from Excel & Clean in Power Query

1. Open **Power BI Desktop**.
2. Go to **Home → Get Data → Excel workbook**.
3. Pick `data/sample_sales_data.xlsx`.
4. In the **Navigator** window, select the **4 Table items** (blue header icon), *not* the worksheet tabs:
   - `SalesTable`
   - `CustomersTable`
   - `ProductsTable`
   - `CalendarTable`
5. Click **Transform Data** to open Power Query Editor:
   - Verify column types:
     - `SalesTable[OrderDate]` and `CalendarTable[Date]` → **Date**
     - `Quantity`, `Year`, `MonthNum` → **Whole Number**
     - `UnitPrice`, `UnitCost`, `SalesAmount`, `TotalCost`, `Profit` → **Fixed decimal number** (or Decimal Number)
     - `DiscountPct` → **Percentage** (or Decimal Number)
   - Remove the duplicate `Region` column from `SalesTable` (keep `CustomersTable[Region]` so there is one unambiguous region attribute in your model).
   - Check column headers and confirm there are zero errors or unexpected blanks at the bottom of the preview.
6. Click **Close & Apply**.

*(Optional CSV practice: `data/csv/` contains matching CSV files if you want to practice **Get Data → Text/CSV** or **Text/CSV By Example**.)*

---

## Step 2: Build the Star-Schema Data Model

Open **Model View** (third icon on the left rail) and verify these three **One-to-Many (`1 → *`)**, **Single** cross-filter direction relationships:

| From (One Side) | To (Many Side) |
| --- | --- |
| `CustomersTable[CustomerID]` | `SalesTable[CustomerID]` |
| `ProductsTable[ProductID]` | `SalesTable[ProductID]` |
| `CalendarTable[Date]` | `SalesTable[OrderDate]` |

Then finish two essential polish steps:
1. Select `CalendarTable` → **Table tools → Mark as date table** → pick `Date`.
2. In **Data/Report View**, select `CalendarTable[MonthName]` → **Column tools → Sort by column** → pick `MonthNum` (likewise sort `MonthShort` by `MonthNum`), so months display Jan → Dec instead of alphabetically.
3. Hide foreign keys on the many side (`SalesTable[CustomerID]`, `SalesTable[ProductID]`, `SalesTable[OrderDate]`) in Report View so end users filter through the dimension tables.

---

## Step 3: Create the `_Measures` Table & Add DAX Measures

1. Click **Home → Enter data**.
2. Name the table `_Measures` and click **Load** (leave it blank).
3. Select `_Measures` in the Data pane, click **New measure**, and add the core formulas from `../dax/measures_copy_paste.dax` (see `../dax/dax_measures.md` for explanations):
   - Core `SUM()` metrics: `Total Sales`, `Total Profit`, `Total Quantity`, `Profit Margin %`
   - Unique counts (`DISTINCT()` / `DISTINCTCOUNT()`): `Distinct Customers`, `Distinct Products`, `Distinct Orders`
   - Row counting (`COUNTROWS()` / `COUNTX()` instead of non-existent `ROWCOUNTX`): `Total Line Items`, `High Value Orders ($5K+)`
   - `CALCULATE()` metrics: `Enterprise Sales`, `All Regions Sales`, `% of All Regions Sales`, `Sales Prior Year`, `Sales YoY %`
   - `RANKX()` & Top 5 metrics: `Customer Rank`, `Product Rank`, `Top 5 Customers Sales`, `Top 5 Products Sales`, `Is Top 5 Customer`, `Is Top 5 Product`
4. After adding your first measure, right-click `Column1` in `_Measures` and click **Delete from model**.
5. Quick check: drop `Total Sales` onto a Card visual. Unfiltered, it should read **`$1,462,821.15`** (or `$1.46M`).

---

## Step 4: Design a Beautiful, Interactive Report Page

1. Apply the theme: **View → Themes → Browse for themes** → select `../themes/modern_executive_theme.json`.
2. Set page canvas to **16:9** (1280 × 720) with a soft `#F4F6FA` background and subtle white rounded visual cards (`#FFFFFF`, 8 px corner radius, light border `#E2E8F0`).
3. Suggested executive layout:
   - **Header bar (top 64 px):** Report title bound to `[Report Title]` + a clean horizontal row of **Slicers** (`Year`, `Region`, `Category`, `Channel`).
   - **KPI card strip (next 105 px):** 5 equal-width cards:
     1. `Total Sales` (`$1.46M`)
     2. `Total Profit` (`$587.4K`)
     3. `Profit Margin %` (`40.2%`)
     4. `Distinct Customers` (`25`)
     5. `Distinct Orders` (`500`)
   - **Middle row (left 65%, right 35%):**
     - Left: **Area / Line Chart** — `Total Sales` & `Total Profit` by `CalendarTable[YearMonth]`
     - Right: **Donut Chart** — `Total Sales` by `ProductsTable[Category]`
   - **Bottom row (left 50%, right 50%):**
     - Left: **Clustered Bar Chart — Top 5 Customers** (`CustomersTable[CustomerName]` × `[Top 5 Customers Sales]`, sorted descending, data labels on)
     - Right: **Clustered Bar Chart — Top 5 Products** (`ProductsTable[ProductName]` × `[Top 5 Products Sales]`, sorted descending, data labels on)
4. Add a second page named **Details** with a **Matrix/Table** listing `CustomerName`, `Total Sales`, `Total Profit`, `Profit Margin %`, and `Customer Rank` (with conditional data bars).

---

## Step 5: Bookmarks, Buttons & Selection Pane

Use Bookmarks + Buttons to make the report feel like a polished app without cluttering the canvas.

### A. Toggle Between "Top 5 Customers" and "Top 5 Products"
1. Open **View → Selection** and **View → Bookmarks**.
2. Place both Top 5 bar charts in the exact same area (optional: give them clear names in Selection Pane: `Chart_Top5_Customers` and `Chart_Top5_Products`).
3. Add two blank buttons (**Insert → Buttons → Blank**) labeled **`Top 5 Customers`** and **`Top 5 Products`**.
4. Configure Bookmark 1:
   - In Selection Pane: show `Chart_Top5_Customers`, hide `Chart_Top5_Products`.
   - In Bookmarks Pane: click **Add** → rename to `View Top 5 Customers`.
   - Click `...` on the bookmark → **uncheck `Data`** (so switching views preserves the user's slicers!) and check **Display**.
5. Configure Bookmark 2:
   - In Selection Pane: hide `Chart_Top5_Customers`, show `Chart_Top5_Products`.
   - Click **Add** → rename to `View Top 5 Products` → **uncheck `Data`**.
6. Link the buttons: select each button → **Format → Action → On → Type: Bookmark** → pick the matching bookmark. *(In Power BI Desktop, use `Ctrl + Click` to trigger buttons.)*

### B. Add a "Reset Filters" Button
1. Clear all slicers to their default unfiltered state.
2. Click **Add** in Bookmarks Pane → rename to `Reset Filters` (leave **Data** checked this time so filters reset!).
3. Insert a **Reset** button (**Insert → Buttons → Reset**) → **Action → Bookmark → `Reset Filters`**.

### C. Add Page Navigation Buttons
- Go to **Insert → Buttons → Navigator → Page navigator** (or add individual Blank buttons with **Action → Page navigation → Details / Overview**).

---

## Step 6: Report vs. Dashboard & Publishing

- In Power BI Desktop, you build a **Report** (multi-page interactive canvas with slicers, cross-filtering, drillthrough, and bookmarks).
- After publishing (**Home → Publish**) to the **Power BI Service**, you can pin key visuals from one or more reports onto a single-page **Dashboard** for quick executive monitoring and mobile layout viewing.

---

## Step 7: Power BI Desktop August 2020 Feature Summary

Since your reference video covers the **August 2020** update, here are the official highlights from that release:

- **Reporting**
  - *Perspectives support for Personalize visuals (Preview)* — expose curated model perspectives instead of every field to end users.
  - *Rectangular lasso select for data points (Preview)* — drag a box to multi-select points on line, area, and scatter charts.
  - *Dynamic formatting support* — expanded dynamic string/number formatting to additional visuals.
- **Analytics**
  - *DirectQuery support for Q&A (Preview)* — ask natural-language questions against DirectQuery models.
- **Data Preparation & Connectivity**
  - *Text/CSV By Example (Preview)* — extract columns from text/CSV files by providing example output values.
  - *New connectors:* Cherwell, Automation Anywhere, and Acterys.
- **Visualizations & AppSource**
  - New AppSource custom visuals including *Linear Gauge by xViz*, *Advanced Pie & Donut by xViz*, *Ratings visual by TME AG*, *Toggle switch by TME AG*, *Drill down Pie PRO by ZoomCharts*, and *ADWISE RoadMap*, plus updates to *ArcGIS Maps*.

Official blog reference: [Power BI Desktop August 2020 Feature Summary](https://community.fabric.microsoft.com/t5/Content/Power-BI-Desktop-August-2020-Feature-Summary/ba-p/1324310)
