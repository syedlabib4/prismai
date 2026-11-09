"use client";
import { useEffect, useRef, useState } from "react";
import {
  api,
  useApp,
  useTask,
  Heading,
  Notice,
  Rich,
  ModelSelect,
  Metrics,
  CopyButton,
  number,
} from "./shared";
import mask from "../../../dist/privacy.js";

export function Comparison({
  composerQuestion,
  actionRef,
  onBusyChange,
  embedded = false,
  onChoose,
} = {}) {
  const ctx = useApp(),
    [localQuestion, setQuestion] = useState(""),
    [selected, setSelected] = useState([]),
    [search, setSearch] = useState(""),
    [open, setOpen] = useState(!ctx.comparison.length),
    [state, setState] = useState(""),
    [conflicts, setConflicts] = useState(null),
    [chosen, setChosen] = useState(null),
    [asked, setAsked] = useState(""),
    pickerRef = useRef(null),
    task = useTask(),
    conflictTask = useTask();
  const question = composerQuestion ?? localQuestion;
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("prism-choose-models", show);
    return () => window.removeEventListener("prism-choose-models", show);
  }, []);
  useEffect(() => {
    if (!embedded) return;
    const dialog = pickerRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open, embedded]);
  useEffect(() => {
    onBusyChange?.(task.busy);
  }, [task.busy, onBusyChange]);
  useEffect(() => {
    if (!selected.length && ctx.models.length)
      setSelected(
        ctx.models
          .filter((m) => m.configured)
          .slice(0, 2)
          .map((m) => m.id),
      );
  }, [ctx.models]);
  async function compare() {
    if (task.busy || !ctx.ready) return;
    if (!question.trim() || !selected.length) {
      task.setError("Enter a question and select models.");
      return;
    }
    setOpen(false);
    setAsked(mask(question));
    setChosen(null);
    ctx.setComparison([]);
    setConflicts(null);
    await task.run(async () => {
      const results = [];
      for (let i = 0; i < selected.length; i += 5) {
        setState(
          `Requesting models ${i + 1}–${Math.min(i + 5, selected.length)} of ${selected.length}…`,
        );
        const data = await api("compare", {
          question: mask(question),
          providers: selected.slice(i, i + 5),
          masking: true,
        });
        results.push(...data.results);
        ctx.setComparison([...results]);
      }
      setState(
        `Completed: ${results.filter((r) => r.ok).length}/${selected.length} responses. Errors are shown per model.`,
      );
    });
  }
  return (
    <>
      {!embedded && <Heading title="Compare the models you choose.">
        Live model outputs, measured latency, source-based review, and conflict
        analysis.
      </Heading>}
      {!embedded && <Notice>
        Catalog presence does not guarantee inference availability or quota.
        Each selected model receives your masked question. Comparisons run in
        batches of five.
      </Notice>}
      <label className="field" hidden={embedded}>
        Question
        <textarea
          id="question"
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>
      {embedded && <button className="compare-selection" onClick={() => setOpen(true)} disabled={task.busy}>{selected.length} models selected · Change models</button>}
      <dialog ref={pickerRef} className="compare-dialog" onCancel={() => setOpen(false)} aria-label="Choose models to compare">
        <div className="section-heading"><div><h2>Choose your perspectives</h2><p className="muted">Select the models you want to compare.</p></div><button onClick={() => setOpen(false)} aria-label="Close model selection">✕</button></div>
      <details
        className="model-picker"
        open
      >
        <summary>{selected.length} models selected · Change selection</summary>
        <div className="section-heading">
          <h3>{ctx.models.length} selectable models</h3>
          <button
            id="select-all"
            onClick={() =>
              setSelected(
                selected.length ===
                  ctx.models.filter((m) => m.configured).length
                  ? []
                  : ctx.models.filter((m) => m.configured).map((m) => m.id),
              )
            }
          >
            Select all
          </button>
        </div>
        <input
          id="model-search"
          className="model-search"
          type="search"
          aria-label="Search available models"
          placeholder="Search models or providers…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="model-grid">
          {ctx.models
            .filter((m) => m.label.toLowerCase().includes(search.toLowerCase()))
            .map((m) => (
              <label key={m.id}>
                <input
                  className="provider"
                  type="checkbox"
                  disabled={!m.configured || task.busy}
                  checked={selected.includes(m.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, m.id]
                        : selected.filter((id) => id !== m.id),
                    )
                  }
                />
                {m.label}
              </label>
            ))}
        </div>
      </details>
      <div className="compare-dialog-footer"><span>{selected.length} selected</span><button className="primary" disabled={!selected.length} onClick={() => setOpen(false)}>Use selected models</button></div>
      </dialog>
      {!embedded && <button onClick={() => { setOpen(true); pickerRef.current?.showModal(); }}>Choose models · {selected.length} selected</button>}
      <button
        id="run-compare"
        ref={actionRef}
        hidden={embedded}
        className="primary"
        disabled={task.busy || !ctx.ready}
        onClick={compare}
      >
        {task.busy ? "Comparing…" : "Compare live responses"}
      </button>
      <p id="compare-state" className="muted" role="status">
        {task.error || state}
      </p>
      <div id="comparison">
        {asked && <div className="bubble user">{asked}</div>}
        <div className="comparison-cards">
          {ctx.comparison.map((result, i) => (
            <article
              className="panel comparison-card"
              data-chosen={chosen === i}
              key={result.selection || result.provider + i}
            >
              <span className="badge">
                {ctx.models.find((m) => m.id === result.selection)?.label ||
                  result.provider}{" "}
                · {result.ok ? "live" : "failed"}
              </span>
              <div className="answer">
                <Rich text={result.ok ? result.text : result.error} />
              </div>
              <p className="tiny">
                {result.model} · {((result.latencyMs || 0) / 1000).toFixed(2)}s
                · {result.tokens || 0} tokens ·{" "}
                {result.estimatedCostUSD == null
                  ? "price unknown"
                  : "estimated $" + result.estimatedCostUSD.toFixed(6)}
              </p>
              {result.ok && (
                <div className="result-actions">
                  <CopyButton text={result.text} />
                  <button className="primary" aria-pressed={chosen === i} onClick={() => { setChosen(i); onChoose?.({question: asked, ...result}); }}>{chosen === i ? "Selected response ✓" : "Use this response"}</button>
                  <button
                    onClick={() => {
                      ctx.setReview({ answer: result.text, evidence: "" });
                      ctx.navigate("verification");
                    }}
                  >
                    Review this answer
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
      {!embedded && <section className="panel" style={{ marginTop: 20 }}>
        <h3>Conflicting claims</h3>
        <p className="muted">
          Review up to five successful responses for direct contradictions.
          Agreement is not evidence of truth.
        </p>
        <button
          id="review-conflicts"
          disabled={conflictTask.busy}
          onClick={() =>
            conflictTask.run(async () => {
              const answers = ctx.comparison.filter((r) => r.ok).slice(0, 5);
              if (answers.length < 2)
                throw Error("Compare at least two successful models first.");
              setConflicts(await api("disagreements", { answers }));
            })
          }
        >
          Review disagreements
        </button>
        <Notice>{conflictTask.error}</Notice>
        {conflicts && (
          <div id="conflicts">
            <p className="muted">
              Flagged answer pairs:{" "}
              {number(conflicts.flaggedPairFraction * 100)}%. This is a conflict
              measure, not accuracy.
            </p>
            {conflicts.conflicts.length ? (
              conflicts.conflicts.map((c, i) => (
                <article className="doc-hit" key={i}>
                  <strong>
                    Answers {c.left} and {c.right}
                  </strong>
                  <blockquote>{c.leftQuote}</blockquote>
                  <blockquote>{c.rightQuote}</blockquote>
                  <p>{c.explanation}</p>
                </article>
              ))
            ) : (
              <p className="muted">
                No direct conflict was identified. This does not establish
                correctness.
              </p>
            )}
          </div>
        )}
      </section>}
    </>
  );
}

export function Knowledge({
  composerQuestion,
  composerModel,
  actionRef,
  uploadRef,
  onBusyChange,
  embedded = false,
} = {}) {
  const ctx = useApp(),
    [embedConsent, setEmbedConsent] = useState(false),
    [qaConsent, setQaConsent] = useState(false),
    [selected, setSelected] = useState([]),
    [localQuestion, setQuestion] = useState(""),
    [model, setModel] = useState("adaptive"),
    [answer, setAnswer] = useState(null),
    [query, setQuery] = useState(""),
    [hits, setHits] = useState(null),
    [uploadState, setUploadState] = useState(""),
    [sourcesOpen, setSourcesOpen] = useState(true),
    sourcesRef = useRef(null),
    task = useTask(),
    uploadTask = useTask();
  const question = composerQuestion ?? localQuestion;
  const SourceContainer = embedded ? "dialog" : "div";
  useEffect(() => {
    if (!embedded) return;
    if (sourcesOpen && sourcesRef.current && !sourcesRef.current.open) sourcesRef.current.showModal();
    if (!sourcesOpen && sourcesRef.current?.open) sourcesRef.current.close();
  }, [sourcesOpen, embedded]);
  useEffect(() => {
    const show = () => setSourcesOpen(true);
    window.addEventListener("prism-choose-documents", show);
    return () => window.removeEventListener("prism-choose-documents", show);
  }, []);
  useEffect(() => {
    onBusyChange?.(task.busy || uploadTask.busy);
  }, [task.busy, uploadTask.busy, onBusyChange]);
  async function upload(files) {
    await uploadTask.run(async () => {
      for (const file of files) {
        setUploadState("Extracting and indexing " + file.name + "…");
        const payload = { name: file.name, allowEmbeddings: embedConsent };
        if (/\.(pdf|docx)$/i.test(file.name)) {
          if (file.size > 1e6) throw Error("PDF/DOCX must be under 1 MB.");
          const bytes = new Uint8Array(await file.arrayBuffer());
          let binary = "";
          for (let i = 0; i < bytes.length; i += 8192)
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          payload.data = btoa(binary);
        } else {
          if (file.size > 2e6) throw Error("Text must be under 2 MB.");
          payload.text = await file.text();
        }
        const result = await api("documents", payload);
        ctx.setDocs((current) => [result.document, ...current]);
        setUploadState(
          result.warning ||
            "Saved as " +
              result.document.indexMode +
              " index." +
              (result.document.truncated
                ? " Indexed the first 64 chunks."
                : ""),
        );
      }
    });
  }
  return (
    <>
      <Heading title="Ask your approved documents.">
        PDF, DOCX, text, and Markdown ingestion with source excerpts and
        optional semantic indexing.
      </Heading>
      {embedded && <button className="compare-selection" onClick={() => setSourcesOpen(true)}>{selected.length || ctx.docs.length} documents · Manage attachments</button>}
      <SourceContainer ref={sourcesRef} className={embedded ? "compare-dialog document-dialog" : ""} onCancel={() => setSourcesOpen(false)} aria-label="Document attachments">
      {embedded && <div className="section-heading"><h2>Your documents</h2><button onClick={() => setSourcesOpen(false)} aria-label="Close document selection">✕</button></div>}
      <section className="panel">
        <h3>Add approved sources</h3>
        <p className="muted">
          Text/Markdown: 2 MB. DOCX: 1 MB. Text-based PDFs: 1 MB, first 25
          pages. Scanned PDFs need OCR. Up to 64 chunks are indexed per
          document.
        </p>
        <label className="field">
          <input
            id="embed-consent"
            type="checkbox"
            checked={embedConsent}
            onChange={(e) => setEmbedConsent(e.target.checked)}
          />
          I approve sending masked text to Cloudflare for semantic embeddings.
        </label>
        <input
          id="docs"
          ref={uploadRef}
          aria-label="Upload approved documents"
          type="file"
          accept=".txt,.md,.pdf,.docx"
          multiple
          disabled={uploadTask.busy || !ctx.ready}
          onChange={(e) => {
            upload([...e.target.files]);
            e.target.value = "";
          }}
        />
        <p id="upload-state" className="muted" role="status">
          {uploadTask.error || uploadState}
        </p>
        <div id="files" className="source-list">
          {ctx.docs.map((doc) => (
            <article key={doc._id}>
              <strong>{doc.name}</strong>
              <small>
                {doc.indexMode || "keyword"} index
                {doc.truncated ? " · first 64 chunks only" : ""}
              </small>
              <div className="result-actions">
                {doc.indexMode !== "semantic" && (
                  <button
                    disabled={uploadTask.busy}
                    onClick={() =>
                      uploadTask.run(async () => {
                        if (!embedConsent)
                          throw Error("Approve semantic indexing above first.");
                        const result = await api("knowledge/index", {
                          documentId: doc._id,
                          consent: true,
                        });
                        ctx.setDocs((current) =>
                          current.map((d) =>
                            d._id === doc._id
                              ? { ...d, indexMode: result.indexMode }
                              : d,
                          ),
                        );
                      })
                    }
                  >
                    Index semantically
                  </button>
                )}
                <button
                  onClick={() =>
                    uploadTask.run(async () => {
                      await api("documents/" + doc._id, undefined, "DELETE");
                      ctx.setDocs((current) =>
                        current.filter((d) => d._id !== doc._id),
                      );
                      setSelected((current) =>
                        current.filter((id) => id !== doc._id),
                      );
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="panel">
        <h3>Document question answering</h3>
        <p className="muted">
          Choose sources below, or leave all unselected to search your
          workspace.
        </p>
        <div id="source-selection" className="source-options">
          {ctx.docs.length ? (
            ctx.docs.map((doc) => (
              <label key={doc._id}>
                <input
                  type="checkbox"
                  checked={selected.includes(doc._id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, doc._id]
                        : selected.filter((id) => id !== doc._id),
                    )
                  }
                />
                {doc.name}
              </label>
            ))
          ) : (
            <p className="muted">Upload at least one document.</p>
          )}
        </div>
        <label className="field" hidden={embedded}>
          Question
          <textarea
            id="kb-question"
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What do these documents say about…?"
          />
        </label>
        <label className="field" hidden={embedded}>
          Answer model
          <ModelSelect id="kb-model" value={model} onChange={setModel} />
        </label>
        <label className="field">
          <input
            id="qa-consent"
            type="checkbox"
            checked={qaConsent}
            onChange={(e) => setQaConsent(e.target.checked)}
          />
          I approve sending the question and retrieved masked excerpts to the
          selected AI provider.
        </label>
      </section>
      {embedded && <div className="compare-dialog-footer"><span>Choose documents, then ask in chat.</span><button className="primary" disabled={!ctx.docs.length || !qaConsent || uploadTask.busy} onClick={() => setSourcesOpen(false)}>Use documents</button></div>}
      </SourceContainer>
      <section className="document-results">
        <button
          className="primary"
          id="ask-docs"
          ref={actionRef}
          hidden={embedded}
          disabled={task.busy || !ctx.ready}
          onClick={() =>
            task.run(async () => {
              if (!qaConsent)
                throw Error("Approve sending retrieved excerpts first.");
              setAnswer(
                await api("knowledge/ask", {
                  question: mask(question),
                  provider: composerModel ?? model,
                  documents: selected,
                  consent: true,
                }),
              );
            })
          }
        >
          {task.busy ? "Retrieving and answering…" : "Ask with citations"}
        </button>
        <Notice>{task.error}</Notice>
        {answer && (
          <div id="kb-answer" aria-live="polite">
            <Rich text={answer.text} />
            <p className="tiny">
              Retrieval: {answer.mode} · {answer.provider || "no model called"}
            </p>
            <Notice>{answer.citationWarning}</Notice>
            {answer.sources.map((source) => (
              <details className="doc-hit" key={source.id}>
                <summary>
                  [{source.id}] {source.name} · page {source.page}, chunk{" "}
                  {source.chunk}
                  {answer.citations.includes(source.id) ? " · cited" : ""}
                </summary>
                <p className="source-hit">{source.text}</p>
              </details>
            ))}
            <button
              onClick={() => {
                ctx.setReview({
                  answer: answer.text,
                  evidence: answer.sources
                    .map((s) => `[${s.id}] ${s.name}\n${s.text}`)
                    .join("\n\n"),
                });
                ctx.navigate("verification");
              }}
            >
              Review evidence support
            </button>
          </div>
        )}
      </section>
      <section className="panel" hidden={embedded}>
        <h3>Exact keyword search</h3>
        <label className="field">
          Search term
          <input
            id="query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          id="search"
          onClick={() =>
            setHits(
              ctx.docs
                .flatMap((d) =>
                  d.text
                    .split(/\n\s*\n/)
                    .map((text, i) => ({ text, name: d.name, index: i })),
                )
                .filter(
                  (h) =>
                    query.trim() &&
                    h.text.toLowerCase().includes(query.toLowerCase()),
                )
                .slice(0, 12),
            )
          }
        >
          Find source excerpts
        </button>
        <div id="results">
          {hits &&
            (hits.length ? (
              hits.map((h, i) => (
                <article className="doc-hit source-hit" key={i}>
                  {h.text}
                  <small>
                    {h.name} · paragraph {h.index + 1}
                  </small>
                </article>
              ))
            ) : (
              <p className="muted">No exact matches.</p>
            ))}
        </div>
      </section>
    </>
  );
}

export function Verification() {
  const ctx = useApp(),
    [answer, setAnswer] = useState(ctx.review?.answer || ""),
    [evidence, setEvidence] = useState(ctx.review?.evidence || ""),
    [model, setModel] = useState("adaptive"),
    [result, setResult] = useState(null),
    [expression, setExpression] = useState(""),
    [calculation, setCalculation] = useState(""),
    task = useTask(),
    calcTask = useTask();
  useEffect(() => {
    ctx.setReview(null);
  }, []);
  return (
    <>
      <Heading title="Check claims against evidence.">
        Source-supported review and deterministic arithmetic checks, with
        uncertainty made explicit.
      </Heading>
      <Notice>
        Inspect the source passages and calculation checks before relying on an
        answer.
      </Notice>
      <label className="field">
        Answer to review
        <textarea
          id="answer-review"
          rows={6}
          maxLength={18000}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </label>
      <label className="field">
        Reference evidence
        <textarea
          id="reference-review"
          rows={6}
          maxLength={16000}
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
          placeholder="Paste approved source excerpts. Without evidence, factual claims remain unverified."
        />
      </label>
      <label className="field">
        Reviewer
        <ModelSelect id="review-model" value={model} onChange={setModel} />
      </label>
      <button
        className="primary"
        id="verify-answer"
        disabled={task.busy || !ctx.ready}
        onClick={() =>
          task.run(async () =>
            setResult(
              await api("verify", { answer, evidence, provider: model }),
            ),
          )
        }
      >
        {task.busy ? "Reviewing evidence…" : "Review claims and calculations"}
      </button>
      <Notice>{task.error}</Notice>
      {result && (
        <div id="verification-result" aria-live="polite">
          <Metrics
            items={[
              ["Evidence coverage", result.evidenceCoverage + "%"],
              ["Extracted claims", result.claims.length],
              ["Arithmetic checks", result.calculations.length],
            ]}
          />
          {result.claims.map((c, i) => (
            <article className="doc-hit" key={i}>
              <span className="badge">{c.verdict}</span>
              <p>{c.claim}</p>
              {c.quote && <blockquote>{c.quote}</blockquote>}
              <p className="muted">{c.explanation}</p>
            </article>
          ))}
          {result.calculations.map((c, i) => (
            <p className="doc-hit" key={i}>
              {c.expression} = {c.claimed} · {c.verdict} · calculated result:{" "}
              {c.actual}
            </p>
          ))}
          <p className="muted">
            {result.confidence} Reviewer: {result.reviewer}.
          </p>
        </div>
      )}
      <section className="panel" style={{ marginTop: 24 }}>
        <h3>Deterministic calculator</h3>
        <label className="field">
          Arithmetic expression
          <input
            id="calculation"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="(17 * 23) / 2"
          />
        </label>
        <button
          id="calculate"
          disabled={calcTask.busy || !ctx.ready}
          onClick={() =>
            calcTask.run(async () =>
              setCalculation(
                String((await api("calculate", { expression })).result),
              ),
            )
          }
        >
          Calculate
        </button>
        <p id="calculation-result" role="status">
          {calcTask.error || calculation}
        </p>
      </section>
    </>
  );
}

const sus = [
  "I think that I would like to use this system frequently.",
  "I found the system unnecessarily complex.",
  "I thought the system was easy to use.",
  "I think that I would need the support of a technical person to be able to use this system.",
  "I found the various functions in this system were well integrated.",
  "I thought there was too much inconsistency in this system.",
  "I would imagine that most people would learn to use this system very quickly.",
  "I found the system very cumbersome to use.",
  "I felt very confident using the system.",
  "I needed to learn a lot of things before I could get going with this system.",
];
export function Environments() {
  const ctx = useApp(),
    [status, setStatus] = useState(null),
    [session, setSession] = useState(null),
    task = useTask();
  const mounted = useRef(true);
  async function refresh() {
    try {
      await api("session", {});
      const data = await api("environments");
      if (mounted.current) {
        setStatus(data);
        if (data.origin) setSession(current => {
          let matches = false;
          try { matches = !current || new URL(current.url).origin === new URL(data.origin).origin; } catch {}
          if (!matches) {
            sessionStorage.removeItem("prism-desktop");
            return null;
          }
          return current;
        });
      }
    } catch (e) {
      if (mounted.current) task.setError(e.message);
    }
  }
  useEffect(() => {
    mounted.current = true;
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("prism-desktop") || "null",
      );
      if (saved && new Date(saved.expiresAt) > new Date()) setSession(saved);
    } catch {}
    refresh();
    return () => {
      mounted.current = false;
    };
  }, []);
  function launch(template) {
    if (task.busy) return;
    if (session) {
      window.open(session.url, "_blank", "noopener,noreferrer");
      return;
    }
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.title = "Starting PrismAI desktop";
      tab.document.body.textContent =
        "Starting your isolated desktop. Please wait…";
    }
    task.run(async () => {
      try {
        await api("session", {});
        const data = await api("environments", { template });
        const next = { ...data, template };
        sessionStorage.setItem("prism-desktop", JSON.stringify(next));
        if (mounted.current) setSession(next);
        if (tab) tab.location.replace(data.url);
      } catch (e) {
        tab?.close();
        throw e;
      } finally {
        refresh();
      }
    });
  }
  async function stop() {
    await api("environments", {
      template: session?.template || "ubuntu",
      action: "stop",
    });
    sessionStorage.removeItem("prism-desktop");
    setSession(null);
    ctx.notify("Desktop session ended.");
    await refresh();
  }
  return (
    <>
      <Heading title="Your Linux desktop, in the browser.">
        Launch an isolated workspace without installing Linux on your device.
      </Heading>
      <p id="gateway-status" className="notice" role="status">
        {!status
          ? "Checking desktop availability…"
          : !status.configured
            ? "Linux hosting is not configured."
            : !status.online
              ? "The Linux host is offline or starting. Please try again shortly."
              : `Linux host connected · ${status.active} of ${status.capacity} session slots in use.`}
      </p>
      <button disabled={task.busy} onClick={refresh}>Refresh availability</button>
      <div className="cols">
        {[
          ["ubuntu", "Ubuntu XFCE"],
          ["alpine", "Alpine XFCE"],
        ].map(([id, name]) => {
          const available = status?.online && status.templates.includes(id);
          return (
            <section className="panel" key={id}>
              <h3>{name}</h3>
              <p className="muted">
                One-hour session · 2 GB memory · 1 CPU. Files are temporary.
                Internet access inside the desktop is disabled.
              </p>
              <button
                className="primary"
                data-launch-os={id}
                disabled={!available || task.busy || (!session && status.active >= status.capacity)}
                onClick={() => launch(id)}
              >
                {task.busy ? "Starting desktop…" : "Launch desktop ↗"}
              </button>
              <p className="tiny">
                {available ? "Ready to launch." : "Not available on this host."}
              </p>
            </section>
          );
        })}
      </div>
      <Notice>{task.error}</Notice>
      {session && (
        <section
          id="desktop-result"
          className="panel"
          style={{ marginTop: 20 }}
        >
          <h3>Your desktop is ready</h3>
          <p className="muted">
            Expires {new Date(session.expiresAt).toLocaleString()}. Its private
            link grants access until expiry.
          </p>
          <a
            className="primary file-button"
            target="_blank"
            rel="noopener noreferrer"
            href={session.url}
          >
            Open desktop ↗
          </a>{" "}
          <button
            id="end-desktop"
            disabled={task.busy}
            onClick={() => task.run(stop)}
          >
            End session
          </button>
        </section>
      )}
      {task.error && (
        <button onClick={() => task.run(stop)}>End any existing session</button>
      )}
      <p className="tiny">
        Each desktop is a temporary workspace with a one-hour limit. End your
        session when finished to free its slot. Availability follows the host's
        running schedule; shutting down the host disconnects active desktops.
      </p>
    </>
  );
}
