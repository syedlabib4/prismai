"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  useApp,
  useTask,
  Heading,
  Notice,
  Rich,
  Metrics,
  Table,
  VoiceControls,
  download,
  number,
} from "./shared";
import engine from "../../../dist/data-engine.js";
import chart from "../lib/chart";
const sample = {
  name: "Sample data",
  headers: ["Month", "Value"],
  rows: [
    ["Jan", "42"],
    ["Feb", "68"],
    ["Mar", "56"],
    ["Apr", "85"],
    ["May", "72"],
    ["Jun", "94"],
  ],
};
function statistics(values) {
  const sorted = [...values].sort((a, b) => a - b),
    count = values.length,
    sum = values.reduce((a, b) => a + b, 0),
    mean = sum / count,
    stddev = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / count);
  return {
    count,
    sum,
    mean,
    median:
      count % 2
        ? sorted[(count - 1) / 2]
        : (sorted[count / 2 - 1] + sorted[count / 2]) / 2,
    min: sorted[0],
    max: sorted.at(-1),
    stddev,
    outliers: stddev
      ? values.filter((v) => Math.abs(v - mean) > 3 * stddev).length
      : 0,
  };
}
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const csvCell = (v) =>
  '"' +
  (typeof v === "string" && /^[=+@-]/.test(v) ? "'" : "") +
  String(v ?? "").replace(/"/g, '""') +
  '"';
function delimited(input, separator) {
  const rows = [],
    row = [];
  let value = "",
    quoted = false;
  const text = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === separator || c === "\n" || c === "\r")) {
      row.push(value);
      value = "";
      if (c !== separator) {
        rows.push(row.splice(0));
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else value += c;
  }
  if (quoted) throw Error("Unclosed quote in delimited file.");
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}
export default function Analytics({
  composerQuestion,
  actionRef,
  uploadRef,
  onBusyChange,
  embedded = false,
} = {}) {
  const ctx = useApp(),
    [data, setData] = useState(ctx.analysis?.data || (embedded ? {name:"", headers:[], rows:[]} : sample)),
    [settings, setSettings] = useState(
      ctx.analysis?.settings || {
        ...engine.defaults(engine.profile(sample.headers, sample.rows)),
        chart: "bar",
        bucket: "raw",
        sort: "source",
      },
    ),
    [types, setTypes] = useState(ctx.analysis?.types || {}),
    [filter, setFilter] = useState(""),
    [page, setPage] = useState(0),
    [rowPage, setRowPage] = useState(0),
    [message, setMessage] = useState(""),
    [insights, setInsights] = useState(""),
    [sheets, setSheets] = useState([]),
    [sheet, setSheet] = useState(0),
    [expanded, setExpanded] = useState(false),
    dashboardRef = useRef(null),
    task = useTask(),
    chartRef = useRef(null),
    revision = useRef(0);
  const Dashboard = embedded ? "dialog" : "div";
  useEffect(() => {
    if (!embedded) return;
    if (expanded && dashboardRef.current && !dashboardRef.current.open) dashboardRef.current.showModal();
    if (!expanded && dashboardRef.current?.open) dashboardRef.current.close();
  }, [expanded, embedded]);
  useEffect(() => {
    const show = () => setExpanded(true);
    window.addEventListener("prism-choose-data", show);
    return () => window.removeEventListener("prism-choose-data", show);
  }, []);
  const profiles = useMemo(
    () =>
      engine.profile(data.headers, data.rows).map((c) => ({
        ...c,
        type: types[c.index] || c.type,
        invalid: data.rows.filter(
          (r) =>
            String(r[c.index] ?? "").trim() &&
            engine.numeric(r[c.index]) === null,
        ).length,
      })),
    [data, types],
  );
  const measures = profiles.filter((c) =>
    ["number", "mixed-number"].includes(c.type),
  );
  const method = measures.length ? settings.aggregate : "count",
    measure = measures.some((c) => c.index === settings.measure)
      ? settings.measure
      : (measures[0]?.index ?? -1),
    group = Math.min(settings.group, data.headers.length - 1),
    date = profiles[group]?.type === "date",
    chartType =
      ["mean", "median"].includes(method) && settings.chart === "pie"
        ? "bar"
        : settings.chart;
  const filtered = useMemo(
    () =>
      data.rows.filter(
        (r) =>
          !filter ||
          r.some((v) =>
            String(v ?? "")
              .toLowerCase()
              .includes(filter.toLowerCase()),
          ),
      ),
    [data, filter],
  );
  const result = useMemo(
    () =>
      engine.aggregate(
        filtered,
        group,
        measure,
        method,
        date ? settings.bucket : "raw",
      ),
    [filtered, group, measure, method, date, settings.bucket],
  );
  const groups = useMemo(() => {
    const values = [...result.groups];
    if (settings.sort === "desc") values.sort((a, b) => b.value - a.value);
    if (settings.sort === "asc") values.sort((a, b) => a.value - b.value);
    if (settings.sort === "label")
      values.sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true }),
      );
    return values;
  }, [result, settings.sort]);
  const raw = useMemo(
    () =>
      method === "count"
        ? filtered.map(() => 1)
        : filtered
            .map((r) => engine.numeric(r[measure]))
            .filter((v) => v !== null),
    [filtered, measure, method],
  );
  const summary = useMemo(
    () =>
      raw.length
        ? {
            column:
              method === "count"
                ? "Row count per group"
                : data.headers[measure],
            groupingColumn: data.headers[group],
            aggregation: method,
            groups: groups.length,
            scope: method === "count" ? "group-counts" : "source-rows",
            sourceRows: raw.length,
            ...statistics(
              method === "count" ? groups.map((g) => g.value) : raw,
            ),
          }
        : null,
    [raw, method, data, measure, group, groups],
  );
  useEffect(() => {
    ctx.setAnalysis({ data, settings, types });
  }, [data, settings, types]);
  useEffect(() => {
    revision.current++;
    setInsights("");
    setPage(0);
    setRowPage(0);
  }, [data, settings, filter, types]);
  const title = `${{ sum: "Total", mean: "Average", median: "Median", count: "Row count" }[method]}${method === "count" ? "" : " " + data.headers[measure]} by ${data.headers[group]}`;
  const visible = groups.slice(page * 12, page * 12 + 12);
  const markup = useMemo(
    () =>
      chart(
        visible.map((g) => g.value),
        visible.map((g) => g.label),
        chartType,
      ),
    [groups, page, chartType],
  );
  function update(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }
  function loadRows(name, rows) {
    const headers = rows
        .shift()
        ?.map((v, i) => String(v ?? "").trim() || "Column " + (i + 1)),
      clean = rows.filter((r) => r.some((v) => String(v ?? "").trim()));
    if (!headers?.length || !clean.length)
      throw Error("A header row and at least one data row are required.");
    if (headers.length > 200 || clean.length > 10000)
      throw Error(
        "Supported limit: 200 columns and 10,000 rows. Split this table first.",
      );
    const next = {
      name,
      headers,
      rows: clean.map((r) => headers.map((_, i) => r[i] ?? "")),
    };
    setData(next);
    setTypes({});
    setSettings({
      ...engine.defaults(engine.profile(headers, next.rows)),
      chart: "bar",
      bucket: "raw",
      sort: "source",
    });
    setFilter("");
    setMessage(
      `Loaded ${next.rows.length} rows. Suggested grouping and measure are selected; adjust them for your question.`,
    );
  }
  function loadSheet(worksheets, index, name) {
    const current = worksheets[index];
    if (current.rowCount > 10001 || current.columnCount > 200)
      throw Error("Worksheet exceeds 10,000 rows or 200 columns.");
    const rows = [];
    current.eachRow({ includeEmpty: true }, (row) => {
      const cells = [];
      for (let j = 1; j <= current.columnCount; j++) {
        const value = row.getCell(j).value;
        cells.push(
          value instanceof Date
            ? value.toISOString().slice(0, 10)
            : value && typeof value === "object"
              ? (value.result ??
                value.text ??
                value.richText?.map((t) => t.text).join("") ??
                "")
              : (value ?? ""),
        );
      }
      rows.push(cells);
    });
    loadRows(name + " · " + current.name, rows);
  }
  async function upload(file) {
    if (!file) return;
    try {
      if (file.size > 5e6) throw Error("File must be under 5 MB.");
      setSheets([]);
      if (/\.xlsx$/i.test(file.name)) {
        const ExcelJS = (await import("exceljs/dist/exceljs.min.js")).default;
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await file.arrayBuffer());
        if (!workbook.worksheets.length) throw Error("No worksheets found.");
        setSheets(
          workbook.worksheets.map((s) => ({ sheet: s, file: file.name })),
        );
        setSheet(0);
        loadSheet(workbook.worksheets, 0, file.name);
      } else if (/\.json$/i.test(file.name)) {
        const rows = JSON.parse(await file.text());
        if (
          !Array.isArray(rows) ||
          !rows.length ||
          rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))
        )
          throw Error("JSON must contain an array of row objects.");
        const headers = [...new Set(rows.flatMap(Object.keys))];
        loadRows(file.name, [
          headers,
          ...rows.map((row) =>
            headers.map((h) =>
              typeof row[h] === "object" && row[h] !== null
                ? JSON.stringify(row[h])
                : (row[h] ?? ""),
            ),
          ),
        ]);
      } else if (/\.(csv|tsv)$/i.test(file.name))
        loadRows(
          file.name,
          delimited(await file.text(), /\.tsv$/i.test(file.name) ? "\t" : ","),
        );
      else throw Error("Choose CSV, TSV, JSON, or .xlsx.");
    } catch (e) {
      setMessage(e.message);
    }
  }
  function local() {
    return summary
      ? `${summary.sourceRows} valid source rows form ${groups.length} groups.\n\n${summary.column}: average ${number(summary.mean)}, median ${number(summary.median)}, minimum ${number(summary.min)}, maximum ${number(summary.max)}.\n\nThe chart shows ${method} by ${summary.groupingColumn}. ${result.excluded} matching rows were excluded. These statistics do not establish causes or predict future values.`
      : "No valid observations.";
  }
  async function analyze() {
    const version = revision.current;
    await task.run(async () => {
      try {
        await api("session", {});
        const answer = await api("analytics/insights", { summary });
        if (version === revision.current)
          setInsights(answer.text + "\n\nProvider: " + answer.provider);
      } catch (e) {
        if (version === revision.current)
          setInsights(
            "AI interpretation is unavailable. Computed summary (generated locally):\n\n" +
              local() +
              "\n\n" +
              e.message,
          );
      }
    });
  }
  function exportCSV() {
    download(
      "prismai-grouped-results.csv",
      [
        ["Group", "Value", "Included rows"],
        ...groups.map((g) => [g.label, g.value, g.count]),
      ]
        .map((r) => r.map(csvCell).join(","))
        .join("\n"),
      "text/csv",
    );
  }
  useEffect(() => {
    onBusyChange?.(task.busy);
  }, [task.busy, onBusyChange]);
  async function applyCommand(command) {
    const c = command.toLowerCase(),
      type = /pie|پائی/.test(c)
        ? "pie"
        : /line|لائن/.test(c)
          ? "line"
          : /bar|بار|ستون/.test(c)
            ? "bar"
            : null;
    if (type) {
      update("chart", type);
      return "Applied chart selection.";
    }
    if (/export|report|رپورٹ/.test(c)) {
      download("prismai-analytics-report.html", report(), "text/html");
      return "Report downloaded.";
    }
    if (/analy|insight|تجزیہ/.test(c)) {
      await analyze();
      return "Interpretation requested.";
    }
    return "Try bar chart, line chart, report export, or analyze.";
  }

  function report() {
    const charts = Array.from(
      { length: Math.ceil(groups.length / 12) },
      (_, i) =>
        chart(
          groups.slice(i * 12, i * 12 + 12).map((g) => g.value),
          groups.slice(i * 12, i * 12 + 12).map((g) => g.label),
          chartType,
        ),
    ).join("");
    return (
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>PrismAI analytics report</title><style>body{font:15px Arial;max-width:1100px;margin:40px auto;padding:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:8px;text-align:left}svg{width:100%}.mobile-bars{display:none}.pie-layout{display:flex}.pie-layout svg{max-width:400px}.pie-legend div{padding:6px}.pie-legend span,.pie-legend strong{margin:8px}pre{white-space:pre-wrap}</style><h1>' +
      esc(title) +
      "</h1><p>" +
      esc(data.name) +
      " · " +
      filtered.length +
      " matching rows · " +
      groups.length +
      " groups · " +
      result.excluded +
      " excluded rows.</p>" +
      charts +
      "<h2>All grouped results</h2><table><tr><th>Group</th><th>Value</th><th>Included rows</th></tr>" +
      groups
        .map(
          (g) =>
            "<tr><td>" +
            esc(g.label) +
            "</td><td>" +
            number(g.value) +
            "</td><td>" +
            g.count +
            "</td></tr>",
        )
        .join("") +
      "</table><h2>Interpretation</h2><pre>" +
      esc(insights || local()) +
      "</pre></html>"
    );
  }
  function exportPNG() {
    const svg = chartRef.current?.querySelector("svg");
    if (!svg) return;
    const box = svg.viewBox.baseVal,
      w = box.width,
      h = box.height;
    let legend = "";
    if (chartType === "pie")
      legend = visible
        .map(
          (g, i) =>
            `<text x="20" y="${h + 90 + i * 26}" font-size="14">${esc(g.label + ": " + number(g.value))}</text>`,
        )
        .join("");
    const height = h + 70 + (legend ? visible.length * 26 + 30 : 0),
      content = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"><rect width="100%" height="100%" fill="white"/><text x="20" y="28" font-size="16" font-family="Arial">${esc(title)}</text><g transform="translate(0 50)">${svg.innerHTML}</g>${legend}</svg>`,
      url = URL.createObjectURL(new Blob([content], { type: "image/svg+xml" })),
      image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = w * 2;
      canvas.height = height * 2;
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) {
          const link = document.createElement("a"),
            u = URL.createObjectURL(blob);
          link.href = u;
          link.download = "prismai-chart-page-" + (page + 1) + ".png";
          link.click();
          setTimeout(() => URL.revokeObjectURL(u), 1000);
        }
      });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      ctx.notify("Chart export failed.");
    };
    image.src = url;
  }
  return (
    <>
      {embedded && (
        <button
          hidden
          ref={actionRef}
          disabled={task.busy}
          onClick={async () => {
            try {
              setMessage(await applyCommand(composerQuestion || ""));
            } catch (error) {
              setMessage(error.message);
            }
          }}
        >
          Apply data command
        </button>
      )}
      {embedded && <section className="panel analysis-chat-card">
        <div className="section-heading"><h3>{data.rows.length ? title : "Analyze a dataset"}</h3><button onClick={() => setExpanded(true)}>{data.rows.length ? "Expand analysis" : "Upload dataset"}</button></div>
        {data.rows.length ? <><p>{data.name} · {data.rows.length} rows · {groups.length} groups</p><div className="analysis-mini-chart" dangerouslySetInnerHTML={{__html:markup}} /><p>{groups.length > 12 ? "Showing the first 12 groups. Expand to explore all results." : "All groups shown."} {summary && `Median ${number(summary.median)} · Minimum ${number(summary.min)} · Maximum ${number(summary.max)}`}</p><Rich text={insights} /><p role="status">{message}</p></> : <p className="muted">Attach a CSV, TSV, JSON or Excel file. Your chart and findings will appear here.</p>}
      </section>}
      <Dashboard ref={dashboardRef} className={embedded ? "compare-dialog analysis-dialog" : ""} onCancel={() => setExpanded(false)} aria-label="Dataset analysis">
      {embedded && <div className="section-heading"><h2>Explore your dataset</h2><button onClick={() => setExpanded(false)} aria-label="Close analysis">✕</button></div>}
      <Heading title="Understand your data.">
        Choose what to compare, inspect data quality, and explore every result.
      </Heading>
      <section className="panel">
        <label className="field">
          Upload a table
          <input
            id="csv"
            ref={uploadRef}
            type="file"
            accept=".csv,.tsv,.json,.xlsx"
            onChange={(e) => {
              upload(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </label>
        <p className="tiny">
          CSV, TSV, JSON objects, or Excel .xlsx · Up to 5 MB and 10,000 rows.
          Files are processed in your browser.
        </p>
        <p id="csv-error" role="status">
          {message}
        </p>
        {sheets.length > 0 && (
          <label className="field">
            Worksheet
            <select
              id="worksheet"
              value={sheet}
              onChange={(e) => {
                const index = +e.target.value;
                setSheet(index);
                try {
                  loadSheet(
                    sheets.map((s) => s.sheet),
                    index,
                    sheets[index].file,
                  );
                } catch (e) {
                  setMessage(e.message);
                }
              }}
            >
              {sheets.map((s, i) => (
                <option key={i} value={i}>
                  {s.sheet.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="analytics-controls">
          <label className="field">
            Group / horizontal axis
            <select
              id="group"
              value={group}
              onChange={(e) => update("group", +e.target.value)}
            >
              {profiles.map((c) => (
                <option key={c.index} value={c.index}>
                  {c.name}
                  {c.type === "identifier" ? " (identifier)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Measure
            <select
              id="column"
              value={measure}
              disabled={method === "count"}
              onChange={(e) => update("measure", +e.target.value)}
            >
              {measures.length ? (
                measures.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.name}
                  </option>
                ))
              ) : (
                <option value={-1}>No numeric measure</option>
              )}
            </select>
          </label>
          <label className="field">
            Calculation
            <select
              id="aggregation"
              value={method}
              onChange={(e) => update("aggregate", e.target.value)}
            >
              <option value="sum" disabled={!measures.length}>
                Total
              </option>
              <option value="mean" disabled={!measures.length}>
                Average
              </option>
              <option value="median" disabled={!measures.length}>
                Median
              </option>
              <option value="count">Row count</option>
            </select>
          </label>
          <label className="field">
            Date interval
            <select
              id="date-bucket"
              value={settings.bucket}
              disabled={!date}
              onChange={(e) => update("bucket", e.target.value)}
            >
              <option value="raw">Exact value</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
              <option value="day">Day</option>
            </select>
          </label>
          <label className="field">
            Chart
            <select
              id="chart-type"
              value={chartType}
              onChange={(e) => update("chart", e.target.value)}
            >
              <option value="bar">Bar chart</option>
              <option value="line">Line chart</option>
              <option
                value="pie"
                disabled={["mean", "median"].includes(method)}
              >
                Pie chart
              </option>
            </select>
          </label>
          <label className="field">
            Sort groups
            <select
              id="sort"
              value={settings.sort}
              onChange={(e) => update("sort", e.target.value)}
            >
              <option value="source">Source order</option>
              <option value="desc">Value: high to low</option>
              <option value="asc">Value: low to high</option>
              <option value="label">Label</option>
            </select>
          </label>
        </div>
        <label className="field">
          Filter rows (all columns)
          <input
            id="data-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="e.g. Karachi or IT"
          />
        </label>
        <p className="tiny">
          Identifiers can be labels and are excluded from numeric measures.
          Change detected types below if needed.
        </p>
      </section>
      <Metrics
        items={[
          ["Matching rows", filtered.length],
          ["Included rows", raw.length],
          ["Groups", groups.length],
          ...(summary && method !== "count"
            ? [
                [
                  `Overall ${method === "sum" ? "total" : method === "median" ? "median" : "average"} ${summary.column}`,
                  method === "sum"
                    ? summary.sum
                    : method === "median"
                      ? summary.median
                      : summary.mean,
                ],
                [
                  "Minimum / Maximum",
                  number(summary.min) + " / " + number(summary.max),
                ],
              ]
            : []),
        ]}
      />
      <section className="panel">
        <h3 id="chart-title">{title}</h3>
        <p id="chart-description" className="muted">
          {data.name} · {filtered.length} matching rows · {groups.length} groups
          · {result.excluded} rows excluded from this calculation.
        </p>
        {summary && (
          <p className="tiny">
            Descriptive statistics (
            {method === "count" ? "group counts" : "source rows"}): median{" "}
            {number(summary.median)} · population standard deviation{" "}
            {number(summary.stddev)}.
          </p>
        )}
        <div
          id="advanced-chart"
          ref={chartRef}
          dangerouslySetInnerHTML={{ __html: markup }}
        />
        <div className="command-row analytics-pagination">
          <button
            id="chart-prev"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            ← Previous
          </button>
          <span id="chart-page" role="status">
            {groups.length
              ? `Groups ${page * 12 + 1}–${Math.min(page * 12 + 12, groups.length)} of ${groups.length}`
              : "0 groups"}
          </span>
          <button
            id="chart-next"
            disabled={(page + 1) * 12 >= groups.length}
            onClick={() => setPage(page + 1)}
          >
            Next →
          </button>
        </div>
        <p className="tiny">
          {groups.length > 12
            ? "Use Next to see every group. Exports include all groups."
            : "All groups are visible."}{" "}
          {chartType === "pie"
            ? "Percentages describe this page only; negative values are displayed as bars."
            : ""}
          {chartType === "line"
            ? " Lines connect source order; use a date column for a time series."
            : ""}
        </p>
        <div className="command-row">
          <button id="export" onClick={exportCSV}>
            ↓ All grouped results CSV
          </button>
          <button id="export-chart" onClick={exportPNG}>
            ↓ This chart PNG
          </button>
          <button
            id="export-report"
            onClick={() =>
              download("prismai-analytics-report.html", report(), "text/html")
            }
          >
            ↓ Full HTML report
          </button>
          <button
            id="print-report"
            onClick={() => {
              const win = window.open("", "_blank");
              if (win) {
                win.document.write(report());
                win.document.close();
                win.focus();
                win.print();
              } else ctx.notify("Allow the report popup to print.");
            }}
          >
            Print / save PDF
          </button>
        </div>
        <details open>
          <summary>Exact values for this chart page</summary>
          <div id="group-table">
            <Table
              headers={[data.headers[group], "Value", "Included rows"]}
              rows={visible.map((g) => [g.label, number(g.value), g.count])}
            />
          </div>
        </details>
      </section>
      <section className="panel analytics-section">
        <h3>Data quality & column types</h3>
        <p className="muted">
          {data.rows.length} source rows · {profiles.length} columns ·{" "}
          {profiles.reduce((a, c) => a + c.missing, 0)} empty cells. Missing or
          invalid numeric values are excluded, never changed to zero. Overall
          averages use source rows.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Column</th>
                <th>Type</th>
                <th>Empty</th>
                <th>Non-numeric*</th>
                <th>Distinct</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((c) => (
                <tr key={c.index}>
                  <td>{c.name}</td>
                  <td>
                    <select
                      aria-label={"Type of " + c.name}
                      value={c.type === "mixed-number" ? "number" : c.type}
                      onChange={(e) =>
                        setTypes({ ...types, [c.index]: e.target.value })
                      }
                    >
                      {["identifier", "category", "number", "date"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </td>
                  <td>{c.missing}</td>
                  <td>
                    {["number", "mixed-number"].includes(c.type)
                      ? c.invalid
                      : "—"}
                  </td>
                  <td>{c.unique}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tiny">
          * Flagged for numeric columns. Convert ambiguous slash dates to
          YYYY-MM-DD.
        </p>
      </section>
      <section className="panel analytics-section">
        <h3>Source data preview</h3>
        <div id="data-preview">
          <Table
            headers={data.headers}
            rows={filtered.slice(rowPage * 10, rowPage * 10 + 10)}
          />
        </div>
        <div className="command-row">
          <button
            id="row-prev"
            disabled={!rowPage}
            onClick={() => setRowPage(rowPage - 1)}
          >
            ← Previous
          </button>
          <span id="row-page">
            Rows {filtered.length ? rowPage * 10 + 1 : 0}–
            {Math.min(rowPage * 10 + 10, filtered.length)} of {filtered.length}
          </span>
          <button
            id="row-next"
            disabled={(rowPage + 1) * 10 >= filtered.length}
            onClick={() => setRowPage(rowPage + 1)}
          >
            Next →
          </button>
        </div>
      </section>
      <section className="panel analytics-section">
        <h3>AI interpretation</h3>
        <p className="muted">
          Only numeric summaries, column labels, and the calculation are sent.
          Individual rows and group values stay in your browser.
        </p>
        <button
          className="primary"
          id="analyze"
          disabled={!summary || task.busy}
          onClick={analyze}
        >
          {task.busy
            ? "Requesting interpretation…"
            : "Explain these statistics"}
        </button>
        <div id="insights" aria-live="polite">
          <Rich text={insights} />
        </div>
      </section>
      <VoiceControls onCommand={applyCommand} />
      {embedded && <div className="analysis-dialog-footer"><button className="primary" disabled={!data.rows.length} onClick={() => setExpanded(false)}>Show in chat</button></div>}
      </Dashboard>
    </>
  );
}
