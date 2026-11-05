"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Library,
  ChartColumn,
  Box,
  Monitor,
  ShieldCheck,
  BadgeCheck,
  FlaskConical,
  Sun,
  Moon,
  Menu,
  ArrowUp,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import {
  AppContext,
  api,
  Heading,
  Notice,
  Rich,
  ModelSelect,
  CopyButton,
  useApp,
  useTask,
} from "./shared";
import {
  Comparison,
  Knowledge,
  Privacy,
  Verification,
  Research,
  Environments,
} from "./modules";
import Analytics from "./analytics";
import Scene from "./scene";
const routes = [
  ["workspace", "Overview", LayoutDashboard],
  ["compare", "Model comparison", ArrowLeftRight],
  ["knowledge", "Knowledge base", Library],
  ["analytics", "Data analytics", ChartColumn],
  ["scene", "3D & VR studio", Box],
  ["environments", "OS environments", Monitor],
  ["privacy", "Privacy & security", ShieldCheck],
  ["verification", "Answer verification", BadgeCheck],
  ["research", "Research & evaluation", FlaskConical],
];
export const initialScene = {
  name: "Prism scene",
  background: "#f1eef9",
  objects: [
    {
      id: "object-0",
      type: "box",
      color: "#8874d8",
      position: [-1, 0.7, 0],
      scale: [1, 1, 1],
      rotation: [0, 20, 0],
      animation: "spin",
    },
    {
      id: "object-1",
      type: "sphere",
      color: "#67b6a2",
      position: [1, 0.7, 0],
      scale: [1, 1, 1],
      rotation: [0, 0, 0],
      animation: "bounce",
    },
  ],
};
export default function Workspace() {
  const [route, setRoute] = useState("workspace"),
    [models, setModels] = useState([]),
    [user, setUser] = useState(null),
    [history, setHistory] = useState([]),
    [docs, setDocs] = useState([]),
    [ready, setReady] = useState(false),
    [connection, setConnection] = useState("Connecting backend…"),
    [navOpen, setNavOpen] = useState(false),
    [dark, setDark] = useState(false),
    [accountOpen, setAccountOpen] = useState(false),
    [masking, setMasking] = useState(true),
    [messages, setMessages] = useState([]),
    [conversationId, setConversationId] = useState(null),
    [chatBusy, setChatBusy] = useState(false),
    [comparison, setComparison] = useState([]),
    [review, setReview] = useState(null),
    [scene, setScene] = useState(initialScene),
    [analysis, setAnalysis] = useState(null),
    [toast, setToast] = useState("");
  const mainRef = useRef(null),
    toastTimer = useRef(null),
    asideRef = useRef(null),
    connectionRequest = useRef(null);
  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  }, []);
  const refresh = useCallback(async () => {
    const [account, conversations, documents] = await Promise.all([
      api("auth/me"),
      api("conversations"),
      api("documents"),
    ]);
    setUser(account.user);
    setHistory(conversations.conversations);
    setDocs(documents.documents);
  }, []);
  const connect = useCallback(() => {
    if (connectionRequest.current) return connectionRequest.current;
    connectionRequest.current = (async () => {
      setConnection("Connecting backend…");
      try {
        const catalog = await api("providers");
        setModels(catalog.providers);
        await api("session", {});
        await refresh();
        setReady(true);
        setConnection("MongoDB connected");
      } catch {
        setReady(false);
        setConnection("Backend unavailable");
      } finally {
        connectionRequest.current = null;
      }
    })();
    return connectionRequest.current;
  }, [refresh]);
  useEffect(() => {
    function sync() {
      const hash = location.hash.slice(1);
      setRoute(routes.some((r) => r[0] === hash) ? hash : "workspace");
      setNavOpen(false);
    }
    sync();
    window.addEventListener("hashchange", sync);
    setDark(document.documentElement.dataset.theme === "dark");
    setMasking(localStorage.getItem("prism-mask") !== "false");
    connect();
    return () => {
      window.removeEventListener("hashchange", sync);
      clearTimeout(toastTimer.current);
    };
  }, [connect]);
  useEffect(() => {
    document.documentElement.dataset.page = route;
    document.title =
      "PrismAI · " + (routes.find((r) => r[0] === route)?.[1] || "Workspace");
  }, [route]);
  useEffect(() => {
    document.body.classList.toggle("nav-open", navOpen);
    function keyboard(e) {
      if (e.key === "Escape") setNavOpen(false);
      if (e.key === "Tab" && navOpen) {
        const items = [...asideRef.current.querySelectorAll("a,button")].filter(
            (el) => !el.disabled,
          ),
          first = items[0],
          last = items.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !asideRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !asideRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => {
      document.body.classList.remove("nav-open");
      document.removeEventListener("keydown", keyboard);
    };
  }, [navOpen]);
  function theme() {
    const value = !dark;
    setDark(value);
    document.documentElement.dataset.theme = value ? "dark" : "light";
    document.documentElement.style.colorScheme = value ? "dark" : "light";
    localStorage.setItem("prism-theme", value ? "dark" : "light");
    window.dispatchEvent(
      new CustomEvent("prism-theme-change", { detail: { dark: value } }),
    );
  }
  function navigate(id) {
    location.hash = id;
    setRoute(id);
    setNavOpen(false);
  }
  function newChat() {
    if (chatBusy) return;
    setMessages([]);
    setConversationId(null);
    navigate("workspace");
  }
  const context = {
    route,
    navigate,
    models,
    user,
    history,
    docs,
    setDocs,
    refresh,
    ready,
    notify,
    masking,
    setMasking,
    messages,
    setMessages,
    conversationId,
    setConversationId,
    chatBusy,
    setChatBusy,
    comparison,
    setComparison,
    review,
    setReview,
    scene,
    setScene,
    analysis,
    setAnalysis,
  };
  const views = {
    workspace: <Home />,
    compare: <Comparison />,
    knowledge: <Knowledge />,
    analytics: <Analytics />,
    scene: <Scene />,
    environments: <Environments />,
    privacy: <Privacy />,
    verification: <Verification />,
    research: <Research />,
  };
  return (
    <AppContext.Provider value={context}>
      <button className="skip-link" onClick={() => mainRef.current.focus()}>
        Skip to content
      </button>
      {navOpen && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      )}
      <aside ref={asideRef}>
        <a className="brand" href="#workspace">
          <span className="logo">
            <img src="/favicon.svg" width="33" height="33" alt="" />
          </span>
          Prism<span>AI</span>
        </a>
        <div className="space">
          P{" "}
          <span>
            Personal workspace<small>Free workspace</small>
          </span>
          <span aria-hidden="true">⌄</span>
        </div>
        <button className="new" id="new" disabled={chatBusy} onClick={newChat}>
          <Plus size={16} /> New conversation
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav id="nav" aria-label="Workspace navigation">
          {routes.map(([id, title, Icon]) => (
            <button
              key={id}
              data-go={id}
              className={route === id ? "active" : ""}
              aria-current={route === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              <i>
                <Icon size={19} />
              </i>
              {title}
              {id === "scene" && <em>LAB</em>}
            </button>
          ))}
        </nav>
        <div className="nav-label recent-label">RECENT CONVERSATIONS</div>
        <div id="recent">
          {history.length ? (
            history.slice(0, 6).map((item) => (
              <button
                key={item.id}
                disabled={chatBusy}
                onClick={() => {
                  setMessages(item.messages || []);
                  setConversationId(item.id);
                  navigate("workspace");
                }}
              >
                {item.title}
              </button>
            ))
          ) : (
            <small style={{ padding: "0 12px" }}>
              Your ideas will appear here
            </small>
          )}
        </div>
        <div className="sidebar-bottom">
          <button
            className="profile"
            id="profile"
            onClick={() => setAccountOpen(true)}
          >
            <span className="avatar">
              {user?.name?.slice(0, 2).toUpperCase() || "PA"}
            </span>
            <span>
              {user?.name || "Guest workspace"}
              <small>
                {user
                  ? "Account synchronized"
                  : "Sign in for cross-device access"}
              </small>
            </span>
            <span aria-hidden="true">⌄</span>
          </button>
        </div>
      </aside>
      <div className="shell">
        <header>
          <button
            id="menu"
            aria-label={navOpen ? "Close navigation" : "Open navigation"}
            aria-controls="nav"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(!navOpen)}
          >
            <Menu size={18} />
          </button>
          <div id="crumb">
            Workspace <span>/</span>{" "}
            <b>{routes.find((r) => r[0] === route)?.[1]}</b>
          </div>
          <div className="header-right">
            <button
              id="theme-toggle"
              onClick={theme}
              aria-label={
                dark ? "Switch to light theme" : "Switch to dark theme"
              }
              aria-pressed={dark}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
              <span className="theme-label">
                {dark ? "Light mode" : "Dark mode"}
              </span>
            </button>
            <span
              className="status"
              data-state={
                ready
                  ? "connected"
                  : connection.includes("unavailable")
                    ? "offline"
                    : "connecting"
              }
            >
              ● {connection}
            </span>
            <button id="privacy-top" onClick={() => navigate("privacy")}>
              <ShieldCheck size={13} /> Privacy protected
            </button>
            <span className="avatar small">PA</span>
          </div>
        </header>
        {connection === "Backend unavailable" && (
          <div className="notice" style={{ margin: "18px 24px 0" }}>
            The backend is currently unavailable. Local analytics and 3D tools
            remain available.{" "}
            <button onClick={connect}>Retry connection</button>
          </div>
        )}
        <main id="main" ref={mainRef} tabIndex={-1}>
          {views[route]}
        </main>
        <footer>
          <span>◈ Many models. One clear perspective.</span>
          <span>PrismAI · Connected AI workspace</span>
        </footer>
      </div>
      {toast && (
        <div id="toast" role="status" style={{ display: "block" }}>
          {toast}
        </div>
      )}
      {accountOpen && <Account onClose={() => setAccountOpen(false)} />}
    </AppContext.Provider>
  );
}
function Home() {
  const ctx = useApp(),
    [prompt, setPrompt] = useState(""),
    [model, setModel] = useState("adaptive"),
    [mode, setMode] = useState("auto");
  async function send() {
    if (ctx.chatBusy || !prompt.trim()) return;
    if (!ctx.ready) {
      ctx.notify("Backend is not connected. Your message has not been sent.");
      return;
    }
    const outgoing = [...ctx.messages, { role: "user", text: prompt.trim() }];
    setPrompt("");
    ctx.setMessages(outgoing);
    ctx.setChatBusy(true);
    try {
      const answer = await api("chat", {
        messages: outgoing.map(({ role, text, imageId }) => ({
          role,
          text,
          imageId,
        })),
        mode,
        provider: model,
        masking: ctx.masking,
        conversationId: ctx.conversationId,
      });
      ctx.setMessages([
        ...outgoing,
        {
          role: "assistant",
          text: answer.text,
          provider: answer.provider,
          model: answer.model,
          imageId: answer.imageId,
          imageUrl: answer.imageUrl,
          imageAlt: answer.imageAlt,
        },
      ]);
      ctx.setConversationId(answer.conversationId);
      await ctx.refresh();
      if (answer.warning) ctx.notify(answer.warning);
    } catch (error) {
      setPrompt(outgoing[outgoing.length - 1].text);
      ctx.setMessages(outgoing.slice(0, -1));
      ctx.notify(error.message);
    } finally {
      ctx.setChatBusy(false);
    }
  }
  const cards = [
    [
      "compare",
      "Model comparison",
      "Explore different perspectives. Compare responses side by side.",
      ArrowLeftRight,
    ],
    [
      "knowledge",
      "Knowledge base",
      "Your documents, connected. Find answers grounded in your sources.",
      Library,
    ],
    [
      "analytics",
      "Data analytics",
      "Turn your data into a clearer picture with interactive visualizations.",
      ChartColumn,
    ],
    [
      "scene",
      "3D & VR studio",
      "Create, animate, and explore supported 3D scenes.",
      Box,
    ],
    [
      "environments",
      "OS environments",
      "Launch an isolated Linux workspace in your browser.",
      Monitor,
    ],
    [
      "privacy",
      "Privacy & security",
      "Manage sensitive data and your privacy preferences.",
      ShieldCheck,
    ],
  ];
  return (
    <>
      <div className="hero">
        <div className="eyebrow">
          <span className="dot" />A NEW PERSPECTIVE ON INTELLIGENCE
        </div>
        <h1>
          Big ideas. <span>Clearer possibilities.</span>
        </h1>
        <p className="sub">
          Think, compare, and create with the right intelligence by your side.
        </p>
      </div>
      <div id="chat" className="chat-area" aria-live="polite">
        {ctx.messages.map((m, i) => (
          <article className={"bubble " + m.role} key={i}>
            {m.role === "assistant" ? (
              <>
                <div className="message-label">
                  PrismAI <CopyButton text={m.text} />
                </div>
                <Rich text={m.text} />
                {m.imageId && /^[a-f0-9-]{36}$/.test(m.imageId) && (
                  <figure className="generated-image">
                    <img
                      src={"/api/images/" + m.imageId}
                      alt={m.imageAlt || "AI-generated image"}
                      loading="lazy"
                    />
                    <figcaption>
                      <span>AI-generated · FLUX.1 Schnell</span>
                      <a
                        className="secondary"
                        href={"/api/images/" + m.imageId + "?download=true"}
                        download
                      >
                        Download image ↓
                      </a>
                    </figcaption>
                  </figure>
                )}
                {m.provider && (
                  <p className="tiny">
                    {m.provider} · {m.model}
                    {!m.imageId && " · Not independently verified"}
                  </p>
                )}
              </>
            ) : (
              m.text
            )}
          </article>
        ))}
      </div>
      {ctx.chatBusy && (
        <p className="notice" role="status">
          {mode === "image"
            ? "Creating your image… This may take a minute."
            : "Working on your request…"}
        </p>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label className="compose-label">
          <span>Your message</span>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a question or explore an idea with your connected models…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
        </label>
        <div className="composer-bottom">
          <label className="generation-mode">
            <span>Mode</span>
            <select
              aria-label="Generation mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              disabled={ctx.chatBusy}
            >
              <option value="auto">Auto · chat & images</option>
              <option value="image">Create image</option>
              <option value="text">Text chat</option>
            </select>
          </label>
          {mode !== "image" && (
            <ModelSelect id="model" value={model} onChange={setModel} />
          )}
          <button
            className="send"
            id="send"
            type="submit"
            aria-label="Send message"
            disabled={ctx.chatBusy}
          >
            {ctx.chatBusy ? "…" : <ArrowUp size={21} />}
          </button>
        </div>
      </form>
      {mode === "image" && (
        <p className="tiny">
          Describe the picture you want. Cloudflare FLUX generates one image per
          request; provider usage limits apply.
        </p>
      )}
      <div className="prompt-foot">
        <span>
          {ctx.masking ? "Sensitive data masking enabled" : "Masking disabled"}
        </span>
        <span>English, Urdu & Roman Urdu · Shift + Enter for a new line</span>
      </div>
      <div className="suggestions">
        <button onClick={() => ctx.navigate("compare")}>
          Compare AI perspectives
        </button>
        <button onClick={() => ctx.navigate("analytics")}>
          Visualize my data
        </button>
        <button onClick={() => ctx.navigate("knowledge")}>
          Explore my documents
        </button>
        <button onClick={() => ctx.navigate("scene")}>Create a 3D scene</button>
      </div>
      <div className="section-heading">
        <h2>A workspace for every possibility</h2>
        <span>From a first thought to what’s next</span>
      </div>
      <div className="tools">
        {cards.map(([id, title, desc, Icon], i) => (
          <button
            className="tool"
            data-go={id}
            key={id}
            onClick={() => ctx.navigate(id)}
            style={{
              "--tint": "var(--accent-soft)",
              "--tone": "var(--purple)",
            }}
          >
            <div className="tool-top">
              <span className="tool-icon">
                <Icon size={21} />
              </span>
              <span className="tag">
                {
                  [
                    "MULTI-MODEL",
                    "DOCUMENTS",
                    "INSIGHTS",
                    "IMMERSIVE",
                    "SANDBOX",
                    "PROTECTED",
                  ][i]
                }
              </span>
            </div>
            <h3>{title}</h3>
            <p>{desc}</p>
            <span className="arrow">
              <ArrowUpRight size={14} />
            </span>
          </button>
        ))}
      </div>
      <div className="bottom-grid">
        <section className="panel">
          <div className="section-heading" style={{ margin: 0 }}>
            <h2>Different models. Shared possibilities.</h2>
            <span>{ctx.models.length} catalog-listed models</span>
          </div>
          <div className="model-list">
            {["Groq", "OpenRouter", "Mistral", "Cloudflare", "Google"].map(
              (p) => (
                <span key={p}>{p}</span>
              ),
            )}
          </div>
          <p className="model-note">
            Adaptive selection uses task priors and observed completion success
            and latency. Unknown costs and factual accuracy remain explicit.
          </p>
        </section>
        <section className="panel privacy-panel">
          <h2>Your ideas stay yours.</h2>
          <p>
            Approved document retrieval and sensitive-data masking keep you in
            control.
          </p>
          <button onClick={() => ctx.navigate("privacy")}>
            Explore privacy controls →
          </button>
        </section>
      </div>
    </>
  );
}
function Account({ onClose }) {
  const ctx = useApp(),
    [register, setRegister] = useState(false),
    task = useTask(),
    dialog = useRef(null);
  useEffect(() => {
    dialog.current.querySelector("input,button")?.focus();
    const close = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const items = [...dialog.current.querySelectorAll("input,button")],
          first = items[0],
          last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <div
      className="account-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="panel"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
      >
        <button
          className="close"
          aria-label="Close account dialog"
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="account-title">
          {ctx.user
            ? ctx.user.name
            : register
              ? "Create your account"
              : "Sign in"}
        </h2>
        {ctx.user ? (
          <>
            <p className="muted">{ctx.user.email} · Email is not verified.</p>
            <p className="muted">
              Your account stores conversations, documents, scenes, and
              experiments across devices.
            </p>
            <button
              disabled={task.busy}
              onClick={() =>
                task.run(async () => {
                  await api("auth/logout", {});
                  ctx.setMessages([]);
                  ctx.setConversationId(null);
                  await api("session", {});
                  await ctx.refresh();
                  onClose();
                })
              }
            >
              Sign out
            </button>
          </>
        ) : (
          <form
            id="account-form"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              task.run(async () => {
                await api("auth/" + (register ? "register" : "login"), data);
                ctx.setMessages([]);
                ctx.setConversationId(null);
                await ctx.refresh();
                onClose();
              });
            }}
          >
            <p className="muted">
              {register
                ? "Your current guest workspace will be attached to this account."
                : "Access saved work from another device."}{" "}
              Email verification and password recovery are not available yet.
            </p>
            {register && (
              <label className="field">
                Name
                <input
                  name="name"
                  maxLength={80}
                  required
                  autoComplete="name"
                />
              </label>
            )}
            <label className="field">
              Email
              <input
                name="email"
                type="email"
                maxLength={254}
                required
                autoComplete="email"
              />
            </label>
            <label className="field">
              Password
              <input
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                required
                autoComplete={register ? "new-password" : "current-password"}
              />
            </label>
            <button className="primary" id="auth-submit" disabled={task.busy}>
              {task.busy
                ? "Please wait…"
                : register
                  ? "Create account"
                  : "Sign in"}
            </button>{" "}
            <button
              id="auth-toggle"
              type="button"
              onClick={() => setRegister(!register)}
            >
              {register ? "I already have an account" : "Create an account"}
            </button>
          </form>
        )}
        <Notice>{task.error}</Notice>
      </section>
    </div>
  );
}
