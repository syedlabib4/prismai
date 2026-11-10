"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import {unsafeURL} from "../../../dist/url-safety.js";
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export function uploadDocument(body, signal, onProgress) {
  return new Promise((resolve,reject)=>{
    const xhr = new XMLHttpRequest();
    const abort = ()=>xhr.abort();
    xhr.open('POST','/api/documents');
    xhr.setRequestHeader('Content-Type','application/json');
    xhr.timeout=90000;
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    const cleanup=()=>signal.removeEventListener('abort',abort);
    xhr.onload=()=>{cleanup();try{const data=JSON.parse(xhr.responseText);if(xhr.status>=200&&xhr.status<300)resolve(data);else reject(Error(data.error||'Upload failed.'));}catch{reject(Error('Upload interrupted. Please retry.'));}};
    xhr.onerror=()=>{cleanup();reject(Error('Upload failed. Check your connection.'));};
    xhr.ontimeout=()=>{cleanup();reject(Error('Upload timed out. Please retry.'));};
    xhr.onabort=()=>{cleanup();reject(new DOMException('Upload cancelled','AbortError'));};
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted){cleanup();reject(new DOMException('Upload cancelled','AbortError'));return;}
    xhr.send(JSON.stringify(body));
  });
}
export async function streamChat(body, signal, onDelta) {
  const response = await fetch('/api/chat/stream', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal});
  if (!response.ok) {
    const data = await response.json().catch(()=>({}));
    throw Error(data.error || 'Unable to start response. Please retry.');
  }
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = '', answer;
  try {
    while (true) {
      const {done, value} = await reader.read();
      buffer += decoder.decode(value, {stream:!done});
      let newline;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0,newline); buffer=buffer.slice(newline+1);
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'delta') onDelta(event.text);
        if (event.type === 'error') throw Error(event.error);
        if (event.type === 'done') answer=event.answer;
      }
      if (done) break;
    }
  } finally { reader.releaseLock(); }
  if (!answer) throw Error('Response interrupted. Please retry.');
  return answer;
}
export async function api(path, body, method) {
  const response = await fetch("/api/" + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    credentials: "same-origin",
    signal: AbortSignal.timeout(90000),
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
export function privatePlaceholders(text) {
  const labels = {NAME:'Name', EMAIL:'Email address', PHONE:'Phone number', ADDRESS:'Address', SECRET:'Password or secret', 'API KEY':'API key', 'PRIVATE KEY':'Private key', TOKEN:'Access token'};
  return String(text || '').replace(/\[(NAME|EMAIL|PHONE|ADDRESS|SECRET|API KEY|PRIVATE KEY|TOKEN) REDACTED\]/g, (_, kind) => '[' + labels[kind] + ']');
}
export function Rich({ text }) {
  const [html, setHTML] = useState("");
  useEffect(() => {
    const clean = DOMPurify.sanitize(
      marked.parse(privatePlaceholders(text), { gfm: true }),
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
      if (unsafeURL(a.getAttribute('href'))) {
        const blocked = document.createElement('span');
        blocked.textContent = a.textContent + ' (link blocked)';
        blocked.className = 'blocked-link';
        blocked.title = 'This link failed PrismAI URL safety checks.';
        a.replaceWith(blocked);
        return;
      }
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
          placeholder="line chart banao / data analyze karo"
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
