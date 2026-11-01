"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export async function api(path, body, method) {
  const response = await fetch("/api/" + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("Backend unavailable. Please retry.");
  }
  if (!response.ok)
    throw Error(
      (data.error || "Request failed.") +
        (data.attempts?.length
          ? " " +
            data.attempts
              .map((a) => `${a.provider}: ${a.error || "unavailable"}`)
              .join(" ")
          : ""),
    );
  return data;
}
export function download(name, text, type = "text/plain") {
  const link = document.createElement("a"),
    url = URL.createObjectURL(new Blob([text], { type }));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const number = (n) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);
export function Heading({ title, children }) {
  return (
    <div className="page-head">
      <div>
        <div className="eyebrow">
          <span className="dot" />
          YOUR INTELLIGENCE WORKSPACE
        </div>
        <h1>{title}</h1>
        <p className="sub">{children}</p>
      </div>
    </div>
  );
}
export function Notice({ children }) {
  return children ? (
    <p className="notice" role="status">
      {children}
    </p>
  ) : null;
}
export function Rich({ text }) {
  const [html, setHTML] = useState("");
  useEffect(() => {
    const clean = DOMPurify.sanitize(
      marked.parse(String(text || ""), { gfm: true }),
      {
        USE_PROFILES: { html: true },
        FORBID_TAGS: [
          "img",
          "style",
          "iframe",
          "form",
          "input",
          "button",
          "textarea",
          "select",
          "video",
          "audio",
        ],
        FORBID_ATTR: ["style", "id", "name"],
        ALLOW_DATA_ATTR: false,
      },
    );
    const template = document.createElement("template");
    template.innerHTML = clean;
    template.content.querySelectorAll("a").forEach((a) => {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.referrerPolicy = "no-referrer";
    });
    template.content.querySelectorAll("table").forEach((table) => {
      const wrapper = document.createElement("div");
      wrapper.className = "prose-table";
      table.replaceWith(wrapper);
      wrapper.appendChild(table);
    });
    template.content.querySelectorAll("pre").forEach((pre) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "copy-code";
      button.dataset.copyCode = "true";
      button.textContent = "Copy code";
      pre.before(button);
    });
    setHTML(template.innerHTML);
  }, [text]);
  return (
    <div
      className="prose"
      onClick={async (e) => {
        const button = e.target.closest("[data-copy-code]");
        if (button)
          try {
            await navigator.clipboard.writeText(
              button.nextElementSibling.textContent,
            );
            button.textContent = "Copied";
          } catch {
            button.textContent = "Select code to copy";
          }
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
export function ModelSelect({
  value = "adaptive",
  onChange,
  id,
  adaptive = true,
}) {
  const { models } = useApp();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {adaptive && <option value="adaptive">Adaptive selection</option>}
      {models.map((m) => (
        <option key={m.id} value={m.id} disabled={!m.configured}>
          {m.label}
          {m.configured ? "" : " · unavailable"}
        </option>
      ))}
    </select>
  );
}
export function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(callback) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      return await callback();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
export function VoiceControls({ onCommand }) {
  const [command, setCommand] = useState(""),
    [language, setLanguage] = useState("en-US"),
    [status, setStatus] = useState(""),
    recognition = useRef(null);
  useEffect(() => () => recognition.current?.abort(), []);
  async function apply(value = command) {
    try {
      setStatus(await onCommand(value));
    } catch (e) {
      setStatus(e.message);
    }
  }
  function dictate() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      setStatus(
        "Speech is unavailable in this browser. Type a command instead.",
      );
      return;
    }
    recognition.current?.abort();
    const current = new Speech();
    recognition.current = current;
    current.lang = language;
    current.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setCommand(text);
      apply(text);
    };
    current.onerror = (e) => setStatus("Speech input: " + e.error);
    try {
      current.start();
      setStatus("Listening…");
    } catch {
      setStatus("Microphone could not start.");
    }
  }
  return (
    <section className="panel voice-controls" style={{ marginTop: 20 }}>
      <h3>Voice and typed commands</h3>
      <p className="muted">
        English, Urdu, or Roman Urdu. Speech availability depends on the
        browser; typed commands always work. Audio may be processed by your
        browser’s speech service.
      </p>
      <div className="command-row">
        <select
          id="command-language"
          aria-label="Voice language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          <option value="en-US">English</option>
          <option value="ur-PK">Urdu / Roman Urdu</option>
        </select>
        <input
          id="command"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") apply();
          }}
          placeholder="line chart banao / cube ka rang laal karo"
          aria-label="Command"
        />
        <button id="run-command" onClick={() => apply()}>
          Apply
        </button>
        <button id="record-command" onClick={dictate}>
          Dictate
        </button>
      </div>
      <p id="command-state" className="muted" role="status">
        {status}
      </p>
    </section>
  );
}
export function Metrics({ items }) {
  return (
    <div className="metrics analytics-metrics">
      {items.map(([label, value]) => (
        <div className="panel" key={label}>
          {label}
          <strong>{typeof value === "number" ? number(value) : value}</strong>
        </div>
      ))}
    </div>
  );
}
export function CopyButton({ text, label = "Copy response" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}
export function Table({ headers, rows }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{String(cell ?? "")}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
