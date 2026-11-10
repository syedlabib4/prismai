"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeftRight,
  ChevronDown,
  Search,
  Library,
  ChartColumn,
  Monitor,
  ShieldCheck,
  BadgeCheck,
  Sun,
  Moon,
  Menu,
  ArrowUp,
  Plus,
  Sparkles,
  MessageSquare,
  Image as ImageIcon,
  X,
  Film,
  Globe,
  Folder,
  Files,
  Pencil,
  Mic,
  Presentation,
  Settings,
  CircleHelp,
  LogOut,
  UserRound,
} from "lucide-react";
import {
  AppContext,
  api,
  streamChat,
  Notice,
  Rich,
  ModelSelect,
  CopyButton,
  useApp,
  useTask,
} from "./shared";
import { Comparison, Knowledge, Verification, Environments } from "./modules";
const SlideBuilder = dynamic(() => import("./SlideBuilder"), {loading:()=> <p role="status">Loading slide editor…</p>});
import BrandMark from "./BrandMark";
const Analytics = dynamic(() => import("./analytics"), {loading:()=> <p role="status">Loading data tools…</p>});
import mask from "../../../dist/privacy.js";
import {blockedLink} from "../../../dist/url-safety.js";
import {
  WebsiteBuilder,
  VideoStudio,
  CreativeStudio,
  Projects,
  Library as SavedLibrary,
} from "./Studios";
const routes = [
  ["workspace", "Chat", MessageSquare],
  ["compare", "Model comparison", ArrowLeftRight],
  ["images", "Creative Studio", Sparkles],
  ["videos", "Video Studio", Film],
  ["slides", "AI Slides", Presentation],
  ["websites", "Website Builder", Globe],
  ["projects", "Projects", Folder],
  ["library", "Library", Files],
  ["knowledge", "Knowledge base", Library],
  ["analytics", "Data analytics", ChartColumn],
  ["environments", "OS environments", Monitor],
  ["verification", "Answer verification", BadgeCheck],
];
export default function Workspace() {
  const [route, setRoute] = useState("workspace"),
    [models, setModels] = useState([]),
    [user, setUser] = useState(null),
    [history, setHistory] = useState([]),
    [docs, setDocs] = useState([]),
    [ready, setReady] = useState(false),
    [navOpen, setNavOpen] = useState(false),
    [dark, setDark] = useState(false),
    [accountOpen, setAccountOpen] = useState(false),
    [profileMenu, setProfileMenu] = useState(false),
    [userPanel, setUserPanel] = useState(null),
    [renameItem, setRenameItem] = useState(null),
    [searchOpen, setSearchOpen] = useState(false),
    [chatSearch, setChatSearch] = useState(""),
    [libraryProject, setLibraryProject] = useState(null),
    [chatVersion, setChatVersion] = useState(0),
    [voiceLanguage, setVoiceLanguage] = useState("en-US"),
    [privacyOpen, setPrivacyOpen] = useState(false),
    [messages, setMessages] = useState([]),
    [conversationId, setConversationId] = useState(null),
    [chatBusy, setChatBusy] = useState(false),
    [comparison, setComparison] = useState([]),
    [review, setReview] = useState(null),
    [analysis, setAnalysis] = useState(null),
    [slideAssetId, setSlideAssetId] = useState(null),
    [toast, setToast] = useState("");
  const mainRef = useRef(null),
    toastTimer = useRef(null),
    asideRef = useRef(null),
    connectionRequest = useRef(null);
  const accountIdentity = useRef(undefined);
  const chatWork = useRef(new Map());
  const refreshVersion = useRef(0);
  useEffect(() => {
    chatWork.current.set(conversationId || "draft", {analysis, comparison});
  }, [conversationId, analysis, comparison]);
  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  }, []);
  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current;
    const [account, conversations, documents] = await Promise.all([
      api("auth/me"),
      api("conversations"),
      api("documents"),
    ]);
    if (version !== refreshVersion.current) return;
    const identity = account.user?.id || account.user?._id || account.user?.email || "guest";
    if (accountIdentity.current !== undefined && accountIdentity.current !== identity) {
      chatWork.current.clear();
      setSearchOpen(false); setChatSearch('');
      setAnalysis(null); setComparison([]); setReview(null); setMessages([]);
      setConversationId(null); setLibraryProject(null);
      setSlideAssetId(null);
      sessionStorage.removeItem("prism-desktop");
      setChatVersion(value => value + 1);
    }
    accountIdentity.current = identity;
    setUser(account.user);
    setHistory(conversations.conversations);
    setDocs(documents.documents);
  }, []);
  const connect = useCallback(() => {
    if (connectionRequest.current) return connectionRequest.current;
    connectionRequest.current = (async () => {
      try {
        const catalog = await api("providers");
        setModels(catalog.providers);
        await api("session", {});
        await refresh();
        setReady(true);
      } catch {
        setReady(false);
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
      setPrivacyOpen(hash === "privacy");
      setNavOpen(false);
    }
    sync();
    window.addEventListener("hashchange", sync);
    setDark(document.documentElement.dataset.theme === "dark");
    setVoiceLanguage(localStorage.getItem("prism-voice-language") || "en-US");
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
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    mainRef.current
      ?.querySelectorAll(".tool, .panel")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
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
  useEffect(() => {
    if (!profileMenu) return;
    const items = [
      ...document.querySelectorAll(".profile-menu [role=menuitem]"),
    ];
    items[0]?.focus();
    function keyboard(event) {
      if (event.key === "Escape") {
        setProfileMenu(false);
        document.getElementById("profile")?.focus();
      }
      if (["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        const index = items.indexOf(document.activeElement);
        items[
          (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) %
            items.length
        ]?.focus();
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, [profileMenu]);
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
    setProfileMenu(false);
    location.hash = id;
    setRoute(id);
    setNavOpen(false);
  }
  function newChat() {
    if (chatBusy) return;
    setMessages([]);
    setConversationId(null);
    setAnalysis(null); setComparison([]); setReview(null);
    chatWork.current.delete("draft");
    setChatVersion((value) => value + 1);
    navigate("workspace");
  }
  function openConversation(item) {
    if (chatBusy) return;
    const work = chatWork.current.get(item.id);
    setAnalysis(work?.analysis || null); setComparison(work?.comparison || []);
    setReview(null); setChatVersion(value=>value+1);
    setMessages(item.messages || []); setConversationId(item.id);
    setSearchOpen(false); setChatSearch(''); navigate('workspace');
  }
  const context = {
    route,
    navigate,
    dark,
    theme,
    reconnect: connect,
    voiceLanguage,
    setVoiceLanguage,
    libraryProject,
    setLibraryProject,
    showPrivacy: () => setPrivacyOpen(true),
    models,
    user,
    history,
    docs,
    setDocs,
    refresh,
    ready,
    notify,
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
    analysis,
    setAnalysis,
    slideAssetId,
    setSlideAssetId,
  };
  const views = {
    workspace: <Home key={chatVersion} />,
    images: <CreativeStudio key={user?.id || user?._id || user?.email || "guest"} />,
    videos: <CreativeStudio initialTab="video" />,
    slides: <SlideBuilder key={user?.id || user?._id || user?.email || "guest"} />,
    websites: <WebsiteBuilder />,
    projects: <Projects />,
    library: <SavedLibrary />,
    compare: <Comparison />,
    knowledge: <Knowledge />,
    analytics: <Analytics />,
    environments: <Environments />,
    verification: <Verification />,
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
        <div className="sidebar-brand-row">
        <a className="brand" href="/" aria-label="PrismAI home">
          <span className="logo">
            <BrandMark />
          </span>
          <span className="prism-wordmark">PrismAI</span>
        </a>
        <button className="chat-search-toggle" aria-label="Search recent chats" title="Search recent chats" onClick={()=>{setChatSearch('');setNavOpen(false);setSearchOpen(true);}}><Search size={19}/></button>
        </div>
        <button className="new" id="new" disabled={chatBusy} onClick={newChat}>
          <Plus size={16} /> New conversation
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav id="nav" aria-label="Workspace navigation">
          {routes
            .filter(
              ([id]) =>
                !["verification", "compare", "knowledge", "analytics", "videos"].includes(
                  id,
                ),
            )
            .map(([id, title, Icon]) => (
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
              </button>
            ))}
        </nav>
        <div className="nav-label recent-label">RECENT CONVERSATIONS</div>
        <div id="recent">
          {history.length ? (
            history.map((item) => (
              <div className="recent-row" key={item.id}>
                <button
                  disabled={chatBusy}
                  onClick={() => openConversation(item)}
                >
                  {item.title}
                </button>
                <button
                  className="rename-chat"
                  aria-label={"Rename " + item.title}
                  title="Rename conversation"
                  disabled={chatBusy}
                  onClick={() => setRenameItem(item)}
                >
                  <Pencil size={13} />
                </button>
              </div>
            ))
          ) : (
            <small style={{ padding: "0 12px" }}>
              Start a conversation to see it here
            </small>
          )}
        </div>
        <div className="sidebar-bottom">
          {profileMenu && (
            <>
              <button
                className="profile-dismiss"
                aria-label="Close profile menu"
                onClick={() => setProfileMenu(false)}
              />
              <div
                className="profile-menu"
                role="menu"
                aria-label="Account options"
              >
                <div className="profile-menu-heading">
                  {user?.name || "Your account"}
                  <small>{user?.email || "Guest session"}</small>
                </div>
                <button
                  role="menuitem"
                  onClick={() => {
                    setProfileMenu(false);
                    setNavOpen(false);
                    setAccountOpen(true);
                  }}
                >
                  <UserRound size={16} /> Profile
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setProfileMenu(false);
                    setNavOpen(false);
                    setUserPanel("settings");
                  }}
                >
                  <Settings size={16} /> Settings
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setProfileMenu(false);
                    setNavOpen(false);
                    setUserPanel("help");
                  }}
                >
                  <CircleHelp size={16} /> Help
                </button>
                <button
                  role="menuitem"
                  disabled={chatBusy}
                  onClick={async () => {
                    setProfileMenu(false);
                    if (!user) {
                      setAccountOpen(true);
                      return;
                    }
                    try {
                      await api("auth/logout", {});
                      setMessages([]);
                      setConversationId(null);
                      setLibraryProject(null);
                      await api("session", {});
                      await refresh();
                      navigate("workspace");
                    } catch (error) {
                      notify(error.message);
                    }
                  }}
                >
                  <LogOut size={16} />
                  {user ? "Log out" : "Sign in"}
                </button>
              </div>
            </>
          )}
          <button
            className="profile"
            id="profile"
            onClick={() => setProfileMenu((value) => !value)}
            aria-expanded={profileMenu}
            aria-haspopup="menu"
          >
            <span className="avatar">
              {user?.name?.slice(0, 2).toUpperCase() || "PA"}
            </span>
            <span>
              {user?.name || "Guest workspace"}
              <small>
                {user ? "Personal account" : "Sign in to save your work"}
              </small>
            </span>
            <ChevronDown className="profile-chevron" size={16} aria-hidden="true" />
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
          </div>
        </header>
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          data-page={route}
          data-conversation={messages.length > 0}
        >
          <div className="page-content" key={route}>
            {views[route]}
          </div>
        </main>
        <footer>
          <span>PrismAI</span>
          <span>Check important answers against their sources.</span>
        </footer>
      </div>
      {toast && (
        <div id="toast" role="status" style={{ display: "block" }}>
          {toast}
        </div>
      )}
      {userPanel && (
        <UserPanel kind={userPanel} onClose={() => setUserPanel(null)} />
      )}
      {renameItem && (
        <RenameConversation
          item={renameItem}
          onClose={() => setRenameItem(null)}
          onSaved={async () => {
            await refresh();
            setRenameItem(null);
          }}
        />
      )}
      {searchOpen && <AppDialog title="Search recent chats" onClose={()=>setSearchOpen(false)}>
        <label className="field chat-search-field"><span>Search by title or message</span><input autoFocus type="search" value={chatSearch} onChange={event=>setChatSearch(event.target.value)} placeholder="Find a conversation…"/></label>
        <div className="chat-search-results">{history.filter(item=>!chatSearch.trim() || [item.title,...(item.messages || []).map(message=>message.text)].join(' ').toLocaleLowerCase().includes(chatSearch.trim().toLocaleLowerCase())).map(item=><button key={item.id} disabled={chatBusy} onClick={()=>openConversation(item)}><MessageSquare size={17}/><span><strong>{item.title || 'Untitled conversation'}</strong><small>{mask((item.messages || []).find(message=>message.text?.toLocaleLowerCase().includes(chatSearch.trim().toLocaleLowerCase()))?.text || 'Open conversation').slice(0,110)}</small></span></button>)}
        {!history.length && <p className="muted">Your recent chats will appear here.</p>}
        {!!history.length && !history.some(item=>[item.title,...(item.messages || []).map(message=>message.text)].join(' ').toLocaleLowerCase().includes(chatSearch.trim().toLocaleLowerCase())) && <p className="muted">No matching chats. Try another title or phrase.</p>}
        </div>
      </AppDialog>}
      {accountOpen && <Account onClose={() => setAccountOpen(false)} />}
      {privacyOpen && (
        <PrivacyInfo
          onClose={() => {
            setPrivacyOpen(false);
            if (location.hash === "#privacy")
              window.history.replaceState(null, "", "#workspace");
          }}
        />
      )}
    </AppContext.Provider>
  );
}
function Home({ initialMode = "auto" } = {}) {
  const ctx = useApp(),
    [prompt, setPrompt] = useState(""),
    [model, setModel] = useState("adaptive"),
    [mode, setMode] = useState(initialMode),
    [workflowBusy, setWorkflowBusy] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const scrollRef = useRef(null);
  const requestRef = useRef(null);
  const homeMounted = useRef(true);
  useEffect(() => { homeMounted.current = true; return () => {homeMounted.current = false; requestRef.current?.abort();}; }, []);
  const actionRef = useRef(null),
    uploadRef = useRef(null),
    speech = useRef(null),
    fileChooser = useRef(null);
  const [listening, setListening] = useState(false),
    [pendingFile, setPendingFile] = useState(null);
  useEffect(() => () => speech.current?.abort(), []);
  function dictate() {
    if (listening) {
      speech.current?.stop();
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      ctx.notify(
        "Voice input is unavailable in this browser. Try Chrome or Edge.",
      );
      return;
    }
    const recognition = new Recognition();
    speech.current = recognition;
    recognition.lang = ctx.voiceLanguage;
    recognition.onresult = (event) =>
      setPrompt(
        (value) => (value ? value + " " : "") + event.results[0][0].transcript,
      );
    recognition.onerror = () => {
      setListening(false);
      ctx.notify(
        "Microphone input could not be completed. Check browser permissions.",
      );
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
      setListening(true);
    } catch {
      ctx.notify("Microphone could not start.");
    }
  }
  function attachFile(file) {
    if (!file) return;
    const target = /\.(csv|tsv|json|xlsx)$/i.test(file.name)
      ? "data"
      : /\.(pdf|docx|txt|md)$/i.test(file.name)
        ? "documents"
        : null;
    if (!target) {
      ctx.notify(
        "Choose a PDF, DOCX, TXT, Markdown, CSV, TSV, JSON, or XLSX file.",
      );
      return;
    }
    if (target === "documents" && !ctx.ready) {
      ctx.notify("Reconnect to upload documents.");
      return;
    }
    setMode(target);
    setPendingFile(file);
  }
  useEffect(() => {
    if (!pendingFile || !uploadRef.current) return;
    const transfer = new DataTransfer();
    transfer.items.add(pendingFile);
    uploadRef.current.files = transfer.files;
    uploadRef.current.dispatchEvent(new Event("change", { bubbles: true }));
    setPendingFile(null);
  }, [pendingFile, mode]);
  const busy = ctx.chatBusy || workflowBusy;
  useEffect(() => {
    if (["auto", "text", "image"].includes(mode)) {
      const area = scrollRef.current;
      if (area) area.scrollTop = area.scrollHeight;
    }
  }, [ctx.messages.length, ctx.chatBusy, mode]);
  const tasks = [
    ["auto", "Auto", "Let PrismAI select a model for your question.", Sparkles],
    [
      "text",
      "Single model",
      "Choose the model you want to answer.",
      MessageSquare,
    ],
    [
      "compare",
      "Compare",
      "Send one question to the selected models.",
      ArrowLeftRight,
    ],
    [
      "documents",
      "Documents",
      "Select sources and approve excerpts, then ask your question.",
      Library,
    ],
    [
      "data",
      "Data",
      "Attach a dataset. Try line chart, analyze, or export report.",
      ChartColumn,
    ],
    ["image", "Images", "Describe the image you want to generate.", ImageIcon],
  ];
  const currentTask = tasks.find((task) => task[0] === mode);
  const workflow = ["compare", "documents", "data"].includes(mode);
  const placeholders = {
    auto: "Ask PrismAI a question…",
    text: "Ask the selected model…",
    compare: "Ask a question to compare across selected models…",
    documents: "What would you like to know about your documents?",
    data: "Try bar chart, line chart, analyze, or export report…",
    image: "Describe the image you want to create…",
  };
  function changeMode(value) {
    if (busy) return;
    if (value === "compare" && mode === "compare") window.dispatchEvent(new Event("prism-choose-models"));
    if (value === "data") setTimeout(() => window.dispatchEvent(new Event("prism-choose-data")), 0);
    setMode(value);
    if (value === "text" && model === "adaptive")
      setModel(ctx.models.find((item) => item.configured)?.id || "adaptive");
  }
  async function send() {
    if (busy || !prompt.trim()) return;
    if (blockedLink(prompt)) {ctx.notify('Remove the suspicious link. Use a direct public HTTPS URL without credentials or executable downloads.');return;}
    speech.current?.abort();
    setListening(false);
    if (workflow) {
      actionRef.current?.click();
      return;
    }
    if (!ctx.ready) {
      ctx.notify("Connect to PrismAI before sending your message.");
      return;
    }
    const safePrompt = mask(prompt.trim());
    if (safePrompt !== prompt.trim())
      ctx.notify("Sensitive information was masked before sending.");
    const outgoing = [...ctx.messages, { role: "user", text: safePrompt }];
    setPrompt("");
    ctx.setMessages(outgoing);
    ctx.setChatBusy(true);
    const controller = new AbortController();
    requestRef.current = controller;
    let partial = '';
    try {
      const answer = await streamChat({
        messages: outgoing.map(({ role, text, imageId }) => ({
          role,
          text,
          imageId,
        })),
        mode,
        provider: mode === "text" ? model : "adaptive",
        masking: true,
        conversationId: ctx.conversationId,
      }, controller.signal, delta => {
        if (!homeMounted.current || controller.signal.aborted) return;
        partial += delta;
        ctx.setMessages([...outgoing, {role:'assistant', text:partial}]);
      });
      if (!homeMounted.current) return;
      if (controller.signal.aborted) throw new DOMException('Generation stopped', 'AbortError');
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
      await ctx.refresh().catch(() => ctx.notify('Response received. History could not be refreshed; try again shortly.'));
      if (answer.warning) ctx.notify(answer.warning);
    } catch (error) {
      if (!homeMounted.current) return;
      if (error.name === 'AbortError') {
        ctx.setMessages(partial ? [...outgoing, {role:'assistant', text:partial + '\n\n*Generation stopped.*'}] : outgoing.slice(0,-1));
        if (!partial) setPrompt(safePrompt);
        return;
      }
      setPrompt(outgoing[outgoing.length - 1].text);
      ctx.setMessages(outgoing.slice(0, -1));
      ctx.notify(error.message);
    } finally {
      ctx.setChatBusy(false);
    }
  }
  return (
    <div
      className="chat-workbench"
      data-ready={ctx.ready}
      data-mode={mode}
      data-empty={!ctx.messages.length && !workflow}
    >
      <div className="chat-scroll-area" ref={scrollRef}>
        {!ctx.messages.length && !workflow && (
          <div className="chat-welcome">
            <img src="/favicon.svg" alt="" width="42" height="42" />
            <h1>One question. A new perspective.</h1>
            <p>Choose a task below, then ask PrismAI.</p>
          </div>
        )}
        <div id="chat" className="chat-area" aria-live="polite">
          {ctx.messages.map((m, i) => (
            <article className={"bubble " + m.role} key={i}>
              {m.role === "assistant" ? (
                <>
                  <div className="message-label">
                    PrismAI <CopyButton text={m.text} />
                  </div>
                  <Rich text={mask(m.text)} />
                  {!m.imageId && (
                    <button
                      className="verify-response"
                      onClick={() => {
                        ctx.setReview({ answer: mask(m.text), evidence: "" });
                        ctx.navigate("verification");
                      }}
                    >
                      <BadgeCheck size={15} /> Check answer
                    </button>
                  )}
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
        {workflow && (
          <section
            className="composer-workflow"
            aria-label={mode + " workspace"}
            key={mode}
          >
            {mode === "compare" && (
              <Comparison
                embedded
                composerQuestion={prompt}
                actionRef={actionRef}
                onBusyChange={setWorkflowBusy}
                onChoose={(result) => {
                  ctx.setMessages([...ctx.messages, {role: "user", text: result.question}, {role: "assistant", text: result.text, provider: result.provider, model: result.model}]);
                  setPrompt("");
                  setModel(result.selection || "adaptive");
                  setMode("text");
                  ctx.notify("Response selected. Continue the conversation with this model.");
                }}
              />
            )}
            {mode === "documents" && (
              <Knowledge
                embedded
                composerQuestion={prompt}
                composerModel={model}
                actionRef={actionRef}
                uploadRef={uploadRef}
                onBusyChange={setWorkflowBusy}
              />
            )}
            {mode === "data" && (
              <Analytics
                embedded
                composerQuestion={prompt}
                actionRef={actionRef}
                uploadRef={uploadRef}
                onBusyChange={setWorkflowBusy}
              />
            )}
          </section>
        )}
        {ctx.chatBusy && (
          <p className="notice" role="status">
            {mode === "image"
              ? "Creating your image… This may take a minute."
              : "Working on your request…"}
          </p>
        )}
        {workflowBusy && (
          <p className="notice" role="status">
            Working on your selected task…
          </p>
        )}
      </div>
      <div className="composer-dock">
        <form
          className="composer"
          aria-busy={busy}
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
              placeholder={placeholders[mode]}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
          </label>
          <div className="composer-bottom">
            <label className="generation-mode mobile-mode">
              <span>Mode</span>
              <select
                aria-label="Generation mode"
                value={mode}
                onChange={(e) => {
                  changeMode(e.target.value);
                }}
                disabled={busy}
              >
                <option value="auto">Auto</option>
                <option value="compare">Compare models</option>
                <option value="documents">Ask documents</option>
                <option value="data">Analyze data</option>
                <option value="image">Create image</option>
                <option value="text">Choose a model</option>
              </select>
            </label>
            {["text", "documents"].includes(mode) && (
              <ModelSelect id="model" value={model} onChange={setModel} />
            )}
            <input
              ref={fileChooser}
              hidden
              type="file"
              aria-label="Attach file"
              accept=".pdf,.docx,.txt,.md,.csv,.tsv,.json,.xlsx"
              onChange={(event) => {
                attachFile(event.target.files[0]);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              className="composer-plus"
              aria-label="Upload file"
              title="Upload document or dataset"
              disabled={busy}
              aria-expanded={attachmentsOpen}
              onClick={() => setAttachmentsOpen(!attachmentsOpen)}
            >
              <Plus size={19} />
            </button>
            {attachmentsOpen && <AppDialog title="Add to your chat" onClose={() => setAttachmentsOpen(false)}>
              <div className="attachment-options">
                <button onClick={() => { setAttachmentsOpen(false); setMode("documents"); window.dispatchEvent(new Event("prism-choose-documents")); }}><Library size={20} /><span>Documents<small>Upload a PDF, Word or text file, or use a saved source.</small></span></button>
                <button onClick={() => { setAttachmentsOpen(false); fileChooser.current.click(); }}><Plus size={20} /><span>Upload a file<small>Attach a document or dataset to analyze.</small></span></button>
                <button onClick={() => { setAttachmentsOpen(false); changeMode("image"); }}><ImageIcon size={20} /><span>Create an image<small>Describe an image for PrismAI to generate.</small></span></button>
              </div>
            </AppDialog>}
            <button
              type="button"
              className={"composer-mic" + (listening ? " listening" : "")}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              title="Voice input"
              aria-pressed={listening}
              disabled={busy}
              onClick={dictate}
            >
              <Mic size={18} />
            </button>
            <button
              className="send"
              key={ctx.chatBusy ? "stop" : "send"}
              id="send"
              type={ctx.chatBusy ? "button" : "submit"}
              aria-label={ctx.chatBusy ? "Stop generating" : workflow ? "Run selected task" : "Send message"}
              onClick={ctx.chatBusy ? (event) => {event.preventDefault();requestRef.current?.abort();} : undefined}
              disabled={!ctx.chatBusy && (busy || !prompt.trim())}
            >
              {ctx.chatBusy ? "■" : busy ? "…" : <ArrowUp size={21} />}
            </button>
          </div>
        </form>
        <div className="task-toolbar" aria-label="Choose a task">
          {tasks.filter(([value]) => !["documents", "image"].includes(value)).map(([value, label, description, Icon]) => (
            <button
              type="button"
              key={value}
              className="task-button"
              data-mode={value}
              aria-pressed={mode === value}
              title={description}
              disabled={busy}
              onClick={() => changeMode(value)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="task-context">
          <span>{currentTask[1]}</span>
          <p>{currentTask[2]}</p>
        </div>

        {prompt && mask(prompt) !== prompt && (
          <section className="privacy-preview privacy-card" aria-label="Privacy protection">
            <div className="privacy-card-heading"><span className="privacy-card-icon"><ShieldCheck size={18}/></span><div><strong>Personal details protected</strong><p>Recognised details will be replaced before sending.</p></div><span className="privacy-card-badge">Masking on</span></div>
            <p className="privacy-card-guidance">{/(?:SECRET|API KEY|PRIVATE KEY|TOKEN) REDACTED/.test(mask(prompt)) ? 'Keep passwords and API keys out of chat. Use placeholders, then enter credentials only in your own secure destination.' : 'Your draft can use placeholders. Fill in your details privately after copying it.'}</p>
            <details><summary>View protected message</summary><pre>{mask(prompt)}</pre></details>
          </section>
        )}
        <div className="prompt-foot">
          <button
            type="button"
            className="privacy-enforced"
            onClick={ctx.showPrivacy}
            aria-label="Privacy protection information"
          >
            <ShieldCheck size={15} /> Sensitive-data masking always on
          </button>
          <span>
            {mode === "data"
              ? "Commands apply to the dataset shown above."
              : mode === "documents"
                ? "Select sources and approve excerpts above, then send your question."
                : mode === "compare"
                  ? "Choose models above, then send your question."
                  : null}
          </span>
        </div>
      </div>
    </div>
  );
}

function AppDialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="user-dialog"
      aria-labelledby="user-dialog-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="user-dialog-heading">
        <h2 id="user-dialog-title">{title}</h2>
        <button onClick={onClose} aria-label="Close dialog">
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function RenameConversation({ item, onClose, onSaved }) {
  const [title, setTitle] = useState(item.title || ""),
    task = useTask();
  return (
    <AppDialog title="Rename conversation" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          task.run(async () => {
            await api("conversations/" + item.id + "/rename", { title });
            await onSaved();
          });
        }}
      >
        <label className="field">
          Conversation name
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={80}
            required
          />
        </label>
        <div className="result-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={task.busy || !title.trim()}>
            {task.busy ? "Saving…" : "Save name"}
          </button>
        </div>
        <Notice>{task.error}</Notice>
      </form>
    </AppDialog>
  );
}
function UserPanel({ kind, onClose }) {
  const ctx = useApp();
  return (
    <AppDialog
      title={kind === "help" ? "Help with PrismAI" : "Settings"}
      onClose={onClose}
    >
      {kind === "settings" ? (
        <>
          <div className="settings-row">
            <div>
              <h3>Appearance</h3>
              <p>Choose a light or dark workspace.</p>
            </div>
            <button id="theme-toggle" onClick={ctx.theme}>
              {ctx.dark ? <Sun size={16} /> : <Moon size={16} />}{" "}
              {ctx.dark ? "Light mode" : "Dark mode"}
            </button>
          </div>
          <label className="field">
            Voice input language
            <select
              value={ctx.voiceLanguage}
              onChange={(event) => {
                ctx.setVoiceLanguage(event.target.value);
                localStorage.setItem(
                  "prism-voice-language",
                  event.target.value,
                );
              }}
            >
              <option value="en-US">English</option>
              <option value="ur-PK">Urdu / Roman Urdu</option>
            </select>
          </label>
          <p className="muted">
            Voice input uses your browser’s speech service and microphone
            permissions.
          </p>
          <div className="settings-row">
            <div>
              <h3>Privacy</h3>
              <p>Sensitive-data masking is always on.</p>
            </div>
            <button
              onClick={() => {
                onClose();
                ctx.showPrivacy();
              }}
            >
              Privacy controls
            </button>
          </div>
        </>
      ) : (
        <div className="help-topics">
          <button
            onClick={async () => {
              await ctx.reconnect();
              ctx.notify("Connection retried. Try your message again.");
            }}
          >
            Retry connection
          </button>
          <details open>
            <summary>Start a chat or compare models</summary>
            <p>
              Write a message, then choose Auto, Single model, or Compare
              beneath the input. In Compare, select the models before sending.
            </p>
          </details>
          <details>
            <summary>Upload a document or dataset</summary>
            <p>
              Use the + button beside the input. Documents open the source
              selector, and spreadsheets open Data. Approve sharing source
              excerpts before asking document questions.
            </p>
          </details>
          <details>
            <summary>Rename and revisit conversations</summary>
            <p>
              Open a conversation from Recents. Use its pencil button to rename
              it. Names and messages are saved with your session or account.
            </p>
          </details>
          <details>
            <summary>Use voice input</summary>
            <p>
              Press the microphone, allow browser permission, and speak. Your
              transcript appears in the input for review before you send. Choose
              its language in Settings.
            </p>
          </details>
        </div>
      )}
    </AppDialog>
  );
}
function PrivacyInfo({ onClose }) {
  const ctx = useApp(),
    dialog = useRef(null),
    task = useTask();
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="privacy-info"
      aria-labelledby="privacy-info-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="privacy-info-head">
        <ShieldCheck size={23} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close privacy information"
        >
          <X size={18} />
        </button>
      </div>
      <h2 id="privacy-info-title">Privacy, built into your chat.</h2>
      <p>
        Supported emails, labelled passwords and API keys, identity numbers, and
        written-out digit sequences are masked before AI requests.
      </p>
      <div className="privacy-info-note">
        Protection is always on. A redacted preview appears when sensitive text
        is detected.
      </div>
      <p className="muted">
        Unfamiliar formats can escape detection. Review the preview and avoid
        sharing credentials or identity documents.
      </p>
      <div className="privacy-data-controls">
        <h3>Saved conversations</h3>
        <p>
          Your conversations are associated with your private session or
          account.
        </p>
        <button
          disabled={!ctx.ready || task.busy || ctx.chatBusy}
          onClick={() =>
            task.run(async () => {
              await api("conversations", undefined, "DELETE");
              ctx.setMessages([]);
              ctx.setConversationId(null);
              await ctx.refresh();
              ctx.notify("Saved conversations cleared.");
            })
          }
        >
          {task.busy ? "Clearing…" : "Clear saved conversations"}
        </button>
      </div>
      <Notice>{task.error}</Notice>
    </dialog>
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
              Your account stores conversations and documents across devices.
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
