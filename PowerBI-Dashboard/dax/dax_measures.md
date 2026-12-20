# DAX Measures Reference

All formulas below match the exact table and column names created when you load the Excel Tables from `data/sample_sales_data.xlsx`:

- `SalesTable`
- `CustomersTable`
- `ProductsTable`
- `CalendarTable`

> **Tip:** Create an empty table named `_Measures` (**Home → Enter data → Name it `_Measures` → Load**). Place every measure inside `_Measures` and delete `Column1` after adding your first measure so Power BI promotes it to a measures-only table at the top of the Data pane.

---

## 1. `SUM()` — Core Aggregations

`SUM()` aggregates numeric values in a single column respecting active filters/slicers.

```dax
Total Sales = SUM(SalesTable[SalesAmount])

Total Cost = SUM(SalesTable[TotalCost])

Total Profit = SUM(SalesTable[Profit])

Total Quantity = SUM(SalesTable[Quantity])

Profit Margin % =
DIVIDE([Total Profit], [Total Sales], 0)
```

- Always prefer `DIVIDE(numerator, denominator, 0)` over `/` so you never get division-by-zero errors on blank filter selections.
- Format:
  - `Total Sales`, `Total Cost`, `Total Profit`: Currency (`$#,##0` or `$#,##0.00`)
  - `Total Quantity`: Whole Number (`#,##0`)
  - `Profit Margin %`: Percentage (`0.0%`)

---

## 2. `DISTINCT()` and `DISTINCTCOUNT()` — Unique Values

`DISTINCT()` returns a **single-column table** of unique values (it is a *table* function, so wrap it inside `COUNTROWS()` or another aggregator when placing it in a Card visual). `DISTINCTCOUNT()` returns the scalar count directly.

```dax
Distinct Customers (DISTINCT) =
COUNTROWS(DISTINCT(SalesTable[CustomerID]))

Distinct Customers =
DISTINCTCOUNT(SalesTable[CustomerID])

Distinct Products =
COUNTROWS(DISTINCT(SalesTable[ProductID]))

Distinct Orders =
DISTINCTCOUNT(SalesTable[OrderID])

Avg Sales per Order =
DIVIDE([Total Sales], [Distinct Orders], 0)
```

> **Note:** On a column containing blanks, `DISTINCT()` includes the `BLANK` row while `DISTINCTCOUNTNOBLANK()` excludes it. In `SalesTable`, all ID columns are populated, so both approaches return the same counts (`25` customers, `15` products, `500` orders unfiltered).

---

## 3. `ROWCOUNTX` Note → Working DAX Equivalents (`COUNTROWS()` & `COUNTX()`)

Many Power BI tutorials casually mention `ROWCOUNTX`, **but DAX does not have a built-in function named `ROWCOUNTX()`**. Using `ROWCOUNTX(...)` in Power BI Desktop will raise a syntax error.

Depending on what you need, use one of these two real DAX functions:

| Goal | Use | Example |
| --- | --- | --- |
| Count rows in a table or filtered table | `COUNTROWS(<table>)` | `Total Line Items = COUNTROWS(SalesTable)` |
| Count rows matching a condition | `COUNTROWS(FILTER(...))` or `CALCULATE(COUNTROWS(...), ...)` | `High Value Orders = CALCULATE(COUNTROWS(SalesTable), SalesTable[SalesAmount] >= 5000)` |
| Count non-blank results of a row-by-row expression | `COUNTX(<table>, <expression>)` | `Profitable Lines = COUNTX(SalesTable, IF(SalesTable[Profit] > 1000, SalesTable[OrderID]))` |

```dax
Total Line Items =
COUNTROWS(SalesTable)

High Value Orders ($5K+) =
CALCULATE(
    COUNTROWS(SalesTable),
    SalesTable[SalesAmount] >= 5000
)

High Profit Lines (COUNTX) =
COUNTX(
    SalesTable,
    IF(SalesTable[Profit] >= 1000, SalesTable[OrderID])
)
```

---

## 4. `CALCULATE()` — Modifying Filter Context

`CALCULATE()` evaluates an expression under modified filters and is the workhorse of DAX.

```dax
Enterprise Sales =
CALCULATE(
    [Total Sales],
    CustomersTable[Segment] = "Enterprise"
)

Online Store Sales =
CALCULATE(
    [Total Sales],
    SalesTable[Channel] = "Online Store"
)

All Regions Sales =
CALCULATE(
    [Total Sales],
    ALL(CustomersTable[Region])
)

% of All Regions Sales =
DIVIDE([Total Sales], [All Regions Sales], 0)

Sales Prior Year =
CALCULATE(
    [Total Sales],
    SAMEPERIODLASTYEAR(CalendarTable[Date])
)

Sales YoY % =
DIVIDE([Total Sales] - [Sales Prior Year], [Sales Prior Year])

Sales YTD =
TOTALYTD([Total Sales], CalendarTable[Date])
```

> Make sure `CalendarTable` is marked as the **Date table** (**Table tools → Mark as date table → Date**) before relying on time-intelligence functions like `SAMEPERIODLASTYEAR()` and `TOTALYTD()`.

---

## 5. `RANKX()` — Ranking & Top 5 Customers / Products

Use `ALLSELECTED()` so rankings react cleanly to slicers (Year, Region, Category, Channel), while still comparing every visible customer or product against its peers.

```dax
Customer Rank =
IF(
    HASONEVALUE(CustomersTable[CustomerName]),
    RANKX(
        ALLSELECTED(CustomersTable[CustomerName]),
        [Total Sales],
        ,
        DESC,
        DENSE
    )
)

Product Rank =
IF(
    HASONEVALUE(ProductsTable[ProductName]),
    RANKX(
        ALLSELECTED(ProductsTable[ProductName]),
        [Total Sales],
        ,
        DESC,
        DENSE
    )
)
```

### Showing Only Top 5 in Charts or Tables

**Option A — DAX Measures with `KEEPFILTERS(TOPN(...))` (recommended for reusable cards & charts):**

```dax
Top 5 Customers Sales =
CALCULATE(
    [Total Sales],
    KEEPFILTERS(
        TOPN(
            5,
            ALLSELECTED(CustomersTable[CustomerName]),
            [Total Sales],
            DESC
        )
    )
)

Top 5 Products Sales =
CALCULATE(
    [Total Sales],
    KEEPFILTERS(
        TOPN(
            5,
            ALLSELECTED(ProductsTable[ProductName]),
            [Total Sales],
            DESC
        )
    )
)
```

- Put `CustomersTable[CustomerName]` on the Y-axis and `[Top 5 Customers Sales]` on the X-axis of a **Clustered Bar Chart**: non-Top-5 customers evaluate to `BLANK` and drop out automatically.
- Put `[Top 5 Customers Sales]` in a **KPI Card** to show the combined revenue of the Top 5 customers!

**Option B — Flag measure as a Visual-Level Filter:**

```dax
Is Top 5 Customer =
IF([Customer Rank] <= 5 && NOT ISBLANK([Customer Rank]), 1, 0)

Is Top 5 Product =
IF([Product Rank] <= 5 && NOT ISBLANK([Product Rank]), 1, 0)
```

Drop `[Is Top 5 Customer]` into the **Filters on this visual** well and set `is 1`.

**Option C — Built-in Visual Top N Filter (no DAX needed):**
Select the bar chart → **Filters pane** → expand `CustomerName` → Filter type: **Top N** → Show items: **Top 5** → By value: `[Total Sales]` → **Apply filter**.

---

## 6. Dynamic Titles & Context Helper Measures

```dax
Top 5 Share of Total % =
DIVIDE([Top 5 Customers Sales], [Total Sales], 0)

Report Title =
VAR SelectedYear =
    IF(
        HASONEVALUE(CalendarTable[Year]),
        FORMAT(SELECTEDVALUE(CalendarTable[Year]), "0"),
        "All Years (2024–2025)"
    )
VAR SelectedRegion =
    IF(
        HASONEVALUE(CustomersTable[Region]),
        SELECTEDVALUE(CustomersTable[Region]),
        "All Regions"
    )
RETURN
    "Sales Performance — " & SelectedYear & " | " & SelectedRegion
```

Assign `[Report Title]` to a text box or header visual via **Format → Title → Text → fx (Conditional formatting)**.
