"use client";
import { useEffect, useState } from "react";
import {
  Presentation,
  Plus,
  Download,
  ChevronLeft,
  ChevronRight,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { api, useApp, useTask, Heading, Notice, ModelSelect } from "./shared";
import Illustration from "./Illustration";

const palettes = {
  navy: { bg: "101D35", ink: "F3F7FF", accent: "6AA9FF" },
  paper: { bg: "FAF8F3", ink: "203047", accent: "2864C5" },
  forest: { bg: "102A26", ink: "F2FAF5", accent: "87D6B4" },
};
export default function SlideBuilder() {
  const ctx = useApp(),
    task = useTask();
  const [brief, setBrief] = useState(""),
    [audience, setAudience] = useState("General audience"),
    [tone, setTone] = useState("Professional"),
    [count, setCount] = useState(6),
    [provider, setProvider] = useState("adaptive"),
    [deck, setDeck] = useState(null),
    [active, setActive] = useState(0),
    [instruction, setInstruction] = useState(
      "Make this slide clearer and more concise.",
    ),
    [assetId, setAssetId] = useState(null),
    [dirty, setDirty] = useState(false),
    [present, setPresent] = useState(false);
  useEffect(() => {
    if (ctx.slideAssetId && ctx.ready)
      task.run(async () => {
        const { asset } = await api("assets/" + ctx.slideAssetId);
        if (asset.kind !== "slides")
          throw Error("This item is not a presentation.");
        setDeck(asset.deck);
        setAssetId(asset._id);
        setActive(0);
        setDirty(false);
      });
  }, [ctx.slideAssetId, ctx.ready]);
  useEffect(() => {
    if (!present) return;
    const key = (e) => {
      if (e.key === "Escape") setPresent(false);
      if (e.key === "ArrowRight")
        setActive((i) => Math.min(i + 1, deck.slides.length - 1));
      if (e.key === "ArrowLeft") setActive((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [present, deck?.slides.length]);
  useEffect(() => {
    if (deck) {
      document.getElementById("main")?.scrollTo({top: 0});
      window.scrollTo({top: 0});
    }
  }, [Boolean(deck)]);
  const slide = deck?.slides[active],
    theme = palettes[deck?.theme] || palettes.navy;
  function edit(value) {
    setDeck((current) => ({
      ...current,
      slides: current.slides.map((s, i) =>
        i === active ? { ...s, ...value } : s,
      ),
    }));
    setDirty(true);
  }
  function move(direction) {
    const to = active + direction;
    if (to < 0 || to >= deck.slides.length) return;
    const slides = [...deck.slides];
    [slides[active], slides[to]] = [slides[to], slides[active]];
    setDeck({ ...deck, slides });
    setActive(to);
    setDirty(true);
  }
  async function exportPPT() {
    const { default: PptxGenJS } = await import("pptxgenjs");
    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "PrismAI";
    pptx.subject = deck.title;
    pptx.title = deck.title;
    pptx.theme = {
      headFontFace: "Aptos Display",
      bodyFontFace: "Aptos",
      lang: "en-US",
    };
    deck.slides.forEach((item, index) => {
      const s = pptx.addSlide();
      s.background = { color: theme.bg };
      s.addShape(pptx.ShapeType.rect, {
        x: 0.5,
        y: 0.6,
        w: 0.65,
        h: 0.06,
        fill: { color: theme.accent },
        line: { color: theme.accent },
      });
      s.addText(item.title, {
        x: 0.65,
        y: 1,
        w: 12,
        h: 1.2,
        fontSize: 32,
        bold: true,
        color: theme.ink,
        breakLine: false,
        fit: "shrink",
        margin: 0,
      });
      s.addText(item.subtitle, {
        x: 0.65,
        y: 2.25,
        w: 11.8,
        h: 0.7,
        fontSize: 18,
        color: theme.accent,
        fit: "shrink",
        margin: 0,
      });
      const split = item.layout === "split",
        colW = split ? 5.65 : 11.5;
      item.bullets.forEach((text, i) => {
        const col = split && i >= Math.ceil(item.bullets.length / 2) ? 1 : 0,
          row = col ? i - Math.ceil(item.bullets.length / 2) : i;
        s.addText(text, {
          x: 0.8 + col * 6,
          y: 3.3 + row * 0.62,
          w: colW,
          h: 0.55,
          fontSize: 18,
          color: theme.ink,
          bullet: { indent: 16 },
          fit: "shrink",
          margin: 0,
          paraSpaceAfterPt: 10,
        });
      });
      s.addText(String(index + 1).padStart(2, "0"), {
        x: 11.8,
        y: 6.9,
        w: 0.8,
        h: 0.25,
        fontSize: 10,
        color: theme.accent,
        align: "right",
      });
      s.addNotes(item.notes || "");
    });
    await pptx.writeFile({
      fileName:
        (deck.title.replace(/[^a-z0-9 -]/gi, "").slice(0, 65) ||
          "PrismAI Slides") + ".pptx",
      compression: true,
    });
  }
  const preview = slide && (
    <div
      className={"slide-preview layout-" + slide.layout}
      style={{
        "--slide-bg": "#" + theme.bg,
        "--slide-ink": "#" + theme.ink,
        "--slide-accent": "#" + theme.accent,
      }}
    >
      <span className="slide-kicker">{deck.title}</span>
      <h2>{slide.title}</h2>
      <p>{slide.subtitle}</p>
      <ul>
        {slide.bullets.map((point, i) => (
          <li key={i}>{point}</li>
        ))}
      </ul>
      <span className="slide-number">
        {active + 1} / {deck.slides.length}
      </span>
    </div>
  );
  return (
    <div className="studio-page slide-builder">
      <Heading title="AI Slides">
        Turn a clear brief into a deck you can refine, present and share.
      </Heading>
      <Notice>{task.error}</Notice>
      {!deck ? (
        <div className="slide-start">
          <form
            className="panel slide-brief"
            onSubmit={(e) => {
              e.preventDefault();
              task.run(async () => {
                const result = await api("slides/generate", {
                  brief,
                  audience,
                  tone,
                  count,
                  provider,
                });
                setDeck(result.deck);
                setActive(0);
                setAssetId(null);
                setDirty(true);
              });
            }}
          >
            <label className="field">
              Presentation brief
              <textarea
                rows={7}
                required
                maxLength={6000}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="Pitch our student productivity app to university leaders. Explain the problem, solution, benefits and pilot plan."
              />
            </label>
            <label className="field">
              Audience
              <input
                value={audience}
                required
                maxLength={200}
                onChange={(e) => setAudience(e.target.value)}
              />
            </label>
            <div className="slide-brief-row">
              <label className="field">
                Tone
                <select value={tone} onChange={(e) => setTone(e.target.value)}>
                  {["Professional", "Persuasive", "Educational", "Concise"].map(
                    (t) => (
                      <option key={t}>{t}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                Slides
                <select
                  value={count}
                  onChange={(e) => setCount(+e.target.value)}
                >
                  {[3, 4, 5, 6, 8, 10, 12, 15].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              Writing model
              <ModelSelect value={provider} onChange={setProvider} />
            </label>
            <button className="primary" disabled={task.busy || !ctx.ready}>
              {task.busy ? "Structuring your deck…" : "Generate presentation"}
            </button>
          </form>
          <div className="slide-start-visual">
            <Illustration name="slides" />
            <h2>
              A clear story.
              <br />
              One slide at a time.
            </h2>
            <p>
              Generate an outline and slides, refine the wording with your
              chosen model, then export an editable PowerPoint with speaker
              notes.
            </p>
            <div>
              <span>Editable slides</span>
              <span>Speaker notes</span>
              <span>PowerPoint export</span>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="slide-toolbar">
            <input
              aria-label="Presentation title"
              maxLength={140}
              value={deck.title}
              onChange={(e) => {
                setDeck({ ...deck, title: e.target.value });
                setDirty(true);
              }}
            />
            <select
              aria-label="Presentation theme"
              value={deck.theme}
              onChange={(e) => {
                setDeck({ ...deck, theme: e.target.value });
                setDirty(true);
              }}
            >
              {Object.keys(palettes).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button
              disabled={task.busy}
              onClick={() =>
                task.run(async () => {
                  const result = await api("slides/save", {
                    deck,
                    id: assetId,
                  });
                  setAssetId(result.id);
                  setDirty(false);
                  ctx.notify("Presentation saved to Library.");
                })
              }
            >
              {dirty ? "Save to Library" : "Saved"}
            </button>
            <button onClick={() => setPresent(true)}>Present</button>
            <button disabled={task.busy} onClick={() => task.run(exportPPT)}>
              <Download size={15} /> PowerPoint
            </button>
            <button
              disabled={task.busy}
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm(
                    "Start a new deck? Unsaved edits will be lost.",
                  )
                ) {
                  setDeck(null);
                  setAssetId(null);
                  ctx.setSlideAssetId(null);
                }
              }}
            >
              New deck
            </button>
          </div>
          <div className="slide-editor-layout">
            <nav className="slide-outline" aria-label="Slides">
              {deck.slides.map((item, i) => (
                <button
                  key={i}
                  aria-current={i === active ? "step" : undefined}
                  onClick={() => setActive(i)}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {item.title || "Untitled slide"}
                </button>
              ))}
              <button
                disabled={deck.slides.length >= 15}
                onClick={() => {
                  setDeck({
                    ...deck,
                    slides: [
                      ...deck.slides,
                      {
                        title: "New slide",
                        subtitle: "",
                        bullets: ["Your key point"],
                        notes: "",
                        layout: "content",
                      },
                    ],
                  });
                  setActive(deck.slides.length);
                  setDirty(true);
                }}
              >
                <Plus size={15} /> Add slide
              </button>
            </nav>
            <div className="slide-canvas-area">
              {preview}
              <div className="slide-navigation">
                <button
                  aria-label="Previous slide"
                  disabled={!active}
                  onClick={() => setActive(active - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <span>
                  Slide {active + 1} of {deck.slides.length}
                </span>
                <button
                  aria-label="Next slide"
                  disabled={active === deck.slides.length - 1}
                  onClick={() => setActive(active + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
              <label className="field">
                Speaker notes
                <textarea
                  rows={4}
                  maxLength={1800}
                  value={slide.notes}
                  onChange={(e) => edit({ notes: e.target.value })}
                />
              </label>
            </div>
            <section className="panel slide-inspector">
              <h3>Edit slide</h3>
              <label className="field">
                Title
                <input
                  maxLength={140}
                  value={slide.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
              </label>
              <label className="field">
                Takeaway
                <textarea
                  rows={2}
                  maxLength={240}
                  value={slide.subtitle}
                  onChange={(e) => edit({ subtitle: e.target.value })}
                />
              </label>
              <label className="field">
                Points · one per line
                <textarea
                  rows={7}
                  value={slide.bullets.join("\n")}
                  onChange={(e) =>
                    edit({
                      bullets: e.target.value
                        .split("\n")
                        .slice(0, 5)
                        .map((x) => x.slice(0, 240)),
                    })
                  }
                />
              </label>
              <label className="field">
                Layout
                <select
                  value={slide.layout}
                  onChange={(e) => edit({ layout: e.target.value })}
                >
                  {["title", "content", "split"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <div className="result-actions">
                <button
                  aria-label="Move slide up"
                  disabled={!active}
                  onClick={() => move(-1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  aria-label="Move slide down"
                  disabled={active === deck.slides.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  disabled={deck.slides.length < 2}
                  onClick={() => {
                    setDeck({
                      ...deck,
                      slides: deck.slides.filter((_, i) => i !== active),
                    });
                    setActive(Math.max(0, active - 1));
                    setDirty(true);
                  }}
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
              <hr />
              <h3>Rewrite with AI</h3>
              <label className="field">
                Writing model
                <ModelSelect value={provider} onChange={setProvider} />
              </label>
              <label className="field">
                Instructions
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={task.busy || !instruction.trim()}
                onClick={() =>
                  task.run(async () => {
                    const { slide: replacement } = await api("slides/rewrite", {
                      slide,
                      instruction,
                      provider,
                    });
                    edit(replacement);
                  })
                }
              >
                {task.busy ? "Working…" : "Rewrite this slide"}
              </button>
            </section>
          </div>
        </>
      )}
      {present && (
        <div
          className="slide-presentation"
          role="dialog"
          aria-modal="true"
          aria-label="Presentation"
          onKeyDown={(e) => {
            if (e.key === "Tab") e.stopPropagation();
          }}
        >
          <button autoFocus onClick={() => setPresent(false)}>
            Exit presentation · Esc
          </button>
          {preview}
          <div className="slide-navigation">
            <button disabled={!active} onClick={() => setActive(active - 1)}>
              Previous
            </button>
            <button
              disabled={active === deck.slides.length - 1}
              onClick={() => setActive(active + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
