"use client";
import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import {
  ArrowUpRight,
  Files,
  Folder,
  Globe,
  Image as ImageIcon,
  Plus,
  Download,
  Film,
} from "lucide-react";
import { api, useApp, useTask, Heading, Notice, download } from "./shared";
import Illustration from "./Illustration";

export function CreativeStudio({initialTab = "image"} = {}) {
  const ctx = useApp(), task = useTask();
  const [tab, setTab] = useState(initialTab), [prompt, setPrompt] = useState(""),
    [count, setCount] = useState(1), [ratio, setRatio] = useState("1:1"), [imageModel, setImageModel] = useState("cloudflare"),
    [results, setResults] = useState([]), [videoSource, setVideoSource] = useState(""),
    [videoBusy, setVideoBusy] = useState(false), [progress, setProgress] = useState("");
  async function cropImage(imageId, targetRatio) {
    const response = await fetch("/api/images/" + imageId, {credentials:"same-origin"});
    if (!response.ok) throw Error("Could not load the generated image. Please retry.");
    const bitmap = await createImageBitmap(await response.blob());
    const [w,h] = targetRatio.split(":").map(Number), aspect = w/h;
    const width = Math.min(bitmap.width, bitmap.height * aspect), height = width/aspect;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width); canvas.height = Math.round(height);
    canvas.getContext("2d").drawImage(bitmap,(bitmap.width-width)/2,(bitmap.height-height)/2,width,height,0,0,canvas.width,canvas.height);
    bitmap.close(); return canvas.toDataURL("image/png");
  }
  return <div className="studio-page creative-studio">
    <div className="creative-heading"><div><span className="creative-eyebrow">PRISMAI / CREATE</span><h1>Creative Studio</h1><p>From the first idea to the final frame.</p></div><div className="creative-tabs" aria-label="Creation type">
      <button disabled={task.busy || videoBusy} aria-pressed={tab === "image"} onClick={() => setTab("image")}><ImageIcon size={18}/> Image</button>
      <button disabled={task.busy || videoBusy} aria-pressed={tab === "video"} onClick={() => setTab("video")}><Film size={18}/> Video</button>
    </div></div>
    <div hidden={tab !== "image"} className="creative-image-layout">
      <form className="panel creative-controls" onSubmit={event => {event.preventDefault(); task.run(async()=>{
        const requestedRatio = ratio;
        for(let index=0;index<count;index++) {
          setProgress(`Creating image ${index+1} of ${count}…`);
          const result = await api("chat", {mode:"image",imageModel,provider:"adaptive",messages:[{role:"user",text:prompt}],masking:true});
          const preview = await cropImage(result.imageId, requestedRatio);
          setResults(current => [{id:result.imageId,preview,prompt,model:result.model,ratio:requestedRatio},...current]);
        }
        setProgress("");
      });}}>
        <label className="field">Your image<textarea rows={6} required maxLength={2048} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="A glass perfume bottle on dark stone, soft blue rim lighting, editorial product photography…"/></label>
        <label className="field">Model<select aria-label="Image model" value={imageModel} disabled={task.busy} onChange={e=>setImageModel(e.target.value)}><option value="cloudflare">FLUX.1 Schnell · Cloudflare</option><option value="pollinations-zimage">Z-Image Turbo · Pollinations</option><option value="pollinations-flux">FLUX 1.1 Pro · Pollinations</option></select></label>
        <fieldset disabled={task.busy}><legend>Output shape</legend><div className="creative-segments">{["16:9","4:3","1:1","3:4","9:16"].map(value=><button key={value} type="button" aria-pressed={ratio===value} onClick={()=>setRatio(value)}>{value}</button>)}</div></fieldset>
        <p className="tiny">Shapes use a centered crop of the generated image. The original is saved in your Library.</p>
        <fieldset disabled={task.busy}><legend>Images per request</legend><div className="creative-segments">{[1,2,3,4].map(value=><button type="button" key={value} aria-pressed={count===value} onClick={()=>setCount(value)}>×{value}</button>)}</div></fieldset>
        <button className="primary" disabled={!ctx.ready || task.busy || !prompt.trim()}>{task.busy ? progress : `Generate ${count === 1 ? "image" : count+" images"}`}</button>
        <Notice>{task.error}</Notice><p className="tiny">Each image uses a separate generation request. Pollinations uses your available Quest credits; generation stops when credits run out.</p>
      </form>
      <section className="creative-gallery" aria-label="Generated images" aria-live="polite">
        {!results.length && <div className="creative-empty"><Illustration name="creative"/><h2>Make something worth a second look.</h2><p>Describe your subject, lighting and style. Your images will appear here.</p><span>FLUX.1 Schnell · Image generation</span></div>}
        {results.map((result,index)=><article className="panel creative-result" key={result.id+index}><img src={result.preview} alt={result.prompt}/><div className="creative-result-info"><span>{result.ratio} · {result.model}</span><p>{result.prompt}</p><div className="result-actions"><a className="secondary" href={result.preview} download="prismai-image.png"><Download size={15}/> Download</a><button disabled={videoBusy} onClick={()=>{setVideoSource(result.preview);setTab("video");}}><Film size={15}/> Animate image</button></div></div></article>)}
      </section>
    </div>
    <div hidden={tab !== "video"}><VideoStudio initialSource={videoSource} onBusyChange={setVideoBusy}/></div>
  </div>;
}

function safeWebsite(source) {
  const clean = DOMPurify.sanitize(source, {
    WHOLE_DOCUMENT: true,
    ADD_TAGS: ["style"],
    FORBID_TAGS: [
      "script",
      "iframe",
      "object",
      "embed",
      "form",
      "input",
      "meta",
      "link",
      "base",
    ],
    FORBID_ATTR: ["srcdoc", "action", "formaction"],
  });
  const doc = new DOMParser().parseFromString(clean, "text/html");
  doc.querySelectorAll("[href]").forEach((node) => {
    if (!node.getAttribute("href").startsWith("#"))
      node.removeAttribute("href");
  });
  doc.querySelectorAll("[src]").forEach((node) => {
    if (!node.getAttribute("src").startsWith("data:image/"))
      node.removeAttribute("src");
  });
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content =
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
  doc.head.prepend(policy);
  return "<!doctype html>" + doc.documentElement.outerHTML;
}

export function WebsiteBuilder() {
  const ctx = useApp(),
    task = useTask();
  const [prompt, setPrompt] = useState(""),
    [asset, setAsset] = useState(null),
    [preview, setPreview] = useState("");
  return (
    <div className="studio-page">
      <Heading title="Website Builder">
        Describe a page, generate a design, and download the HTML.
      </Heading>
      <div className="website-layout">
        <form
          className="panel website-brief"
          onSubmit={(event) => {
            event.preventDefault();
            task.run(async () => {
              const result = await api("websites", { prompt });
              setAsset(result.asset);
              setPreview(safeWebsite(result.asset.html));
            });
          }}
        >
          <label className="field">
            Your website brief
            <textarea
              required
              maxLength={4000}
              rows={8}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="A modern portfolio for a photographer. Dark background, large gallery, services and contact details."
            />
          </label>
          <button
            className="primary"
            disabled={!ctx.ready || task.busy || !prompt.trim()}
          >
            {task.busy ? "Building your website…" : "Generate website"}
          </button>
          <Notice>{task.error}</Notice>
          <p className="muted">
            Completed designs are saved to your Library. Preview the page before
            downloading.
          </p>
          {asset && (
            <button
              type="button"
              onClick={() =>
                download("prismai-website.html", preview, "text/html")
              }
            >
              <Download size={15} /> Download HTML
            </button>
          )}
        </form>
        <section className="website-canvas">
          <div className="canvas-bar">
            <Globe size={15} />
            <span>{asset ? "Your generated website" : "Website preview"}</span>
          </div>
          {preview ? (
            <iframe
              title="Generated website preview"
              sandbox=""
              srcDoc={preview}
            />
          ) : (
            <div className="studio-empty">
              <Illustration name="creative" compact />
              <h3>Start with a clear brief.</h3>
              <p>
                Tell PrismAI who the page is for, what it should include, and
                the style you have in mind.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function VideoStudio({initialSource = "", onBusyChange} = {}) {
  const [source, setSource] = useState(""),
    [seconds, setSeconds] = useState(6),
    [motion, setMotion] = useState("zoom"),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(""),
    [error, setError] = useState("");
  const [ratio, setRatio] = useState("16:9"), [resolution, setResolution] = useState(720);
  useEffect(() => { if(initialSource) {setSource(initialSource);setResult("");} }, [initialSource]);
  useEffect(() => {onBusyChange?.(busy);}, [busy,onBusyChange]);
  const canvas = useRef(null),
    frame = useRef(0),
    recorder = useRef(null),
    chunks = useRef([]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      if (recorder.current?.state === "recording") {
        recorder.current.onstop = null;
        recorder.current.stream.getTracks().forEach((track) => track.stop());
        recorder.current.stop();
      }
    },
    [],
  );
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result);
    },
    [result],
  );
  async function renderClip() {
    if (busy || !source) return;
    setError("");
    setResult("");
    setBusy(true);
    try {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream)
        throw Error(
          "Video export needs a browser with MediaRecorder support, such as Chrome or Edge.",
        );
      const image = new window.Image();
      image.src = source;
      await image.decode();
      const node = canvas.current,
        context = node.getContext("2d");
      node.width = ratio === "16:9" ? Math.round(resolution * 16 / 9) : resolution;
      node.height = ratio === "16:9" ? resolution : Math.round(resolution * 16 / 9);
      const stream = node.captureStream(30);
      const mime = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mime) {
        stream.getTracks().forEach((track) => track.stop());
        throw Error("This browser cannot export WebM video.");
      }
      const current = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 3000000,
      });
      recorder.current = current;
      chunks.current = [];
      current.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      current.onerror = () => {
        setError("Video recording failed. Try a shorter clip.");
        setBusy(false);
        stream.getTracks().forEach((track) => track.stop());
      };
      current.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (chunks.current.length)
          setResult(
            URL.createObjectURL(
              new Blob(chunks.current, { type: "video/webm" }),
            ),
          );
        setBusy(false);
      };
      const started = performance.now(),
        duration = seconds * 1000;
      function draw(time) {
        const progress = Math.min((time - started) / duration, 1);
        const scale =
          Math.max(node.width / image.width, node.height / image.height) *
          (motion === "zoom" ? 1 + progress * 0.16 : 1.16);
        const width = image.width * scale,
          height = image.height * scale;
        const x =
          motion === "pan"
            ? (node.width - width) * progress
            : (node.width - width) / 2;
        context.fillStyle = "#090f1e";
        context.fillRect(0, 0, node.width, node.height);
        context.drawImage(image, x, (node.height - height) / 2, width, height);
        if (progress < 1 && current.state === "recording")
          frame.current = requestAnimationFrame(draw);
        else if (current.state === "recording") current.stop();
      }
      current.start();
      draw(started);
    } catch (cause) {
      setError(cause.message);
      setBusy(false);
    }
  }
  return (
    <div className="studio-page">
      <Heading title="Video Studio">
        Turn a still image into a short motion clip, processed in your browser.
      </Heading>
      <div className="website-layout">
        <section className="panel">
          <label className="field">Renderer<select aria-label="Video renderer" disabled={busy}><option>Prism Motion · Image animation</option></select></label>
          <p className="tiny">Animate a still image with camera motion. AI text-to-video models are not connected.</p>
          <fieldset disabled={busy}><legend>Aspect ratio</legend><div className="creative-segments">{["16:9","9:16"].map(value=><button key={value} aria-pressed={ratio===value} onClick={()=>setRatio(value)}>{value}</button>)}</div></fieldset>
          <label className="field">Short-edge resolution<select value={resolution} disabled={busy} onChange={e=>setResolution(Number(e.target.value))}><option value={360}>360 pixels</option><option value={720}>720 pixels</option></select></label>
          <label className="field">
            Starting image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files[0];
                if (!file) return;
                if (file.size > 5e6) {
                  setError("Choose an image under 5 MB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  setSource(String(reader.result));
                  setResult("");
                  setError("");
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          <label className="field">
            Camera motion
            <select
              value={motion}
              onChange={(event) => setMotion(event.target.value)}
              disabled={busy}
            >
              <option value="zoom">Slow zoom</option>
              <option value="pan">Pan across image</option>
            </select>
          </label>
          <label className="field">
            Duration
            <select
              value={seconds}
              onChange={(event) => setSeconds(Number(event.target.value))}
              disabled={busy}
            >
              <option value={3}>3 seconds</option>
              <option value={6}>6 seconds</option>
              <option value={10}>10 seconds</option>
            </select>
          </label>
          <button
            className="primary"
            disabled={busy || !source}
            onClick={renderClip}
          >
            {busy ? "Recording clip…" : "Create motion clip"}
          </button>
          <Notice>{error}</Notice>
          <p className="muted">
            Exports a silent WebM clip. Keep this tab open until recording
            finishes.
          </p>
          {result && (
            <a
              className="secondary"
              href={result}
              download="prismai-motion.webm"
            >
              <Download size={15} /> Download video
            </a>
          )}
        </section>
        <section className="website-canvas">
          <div className="canvas-bar">
            <Film size={16} /> Motion preview
          </div>
          {result ? (
            <video controls src={result} />
          ) : busy ? null : source ? (
            <img src={source} alt="Selected starting frame" />
          ) : (
            <div className="studio-empty">
              <Illustration name="creative" compact />
              <h3>Give your image some movement.</h3>
              <p>
                Upload a landscape, product photo, or an image you created in
                Creative Studio.
              </p>
            </div>
          )}
          <canvas ref={canvas} hidden={!busy} />
        </section>
      </div>
    </div>
  );
}

export function Projects() {
  const ctx = useApp(),
    task = useTask();
  const [projects, setProjects] = useState([]),
    [name, setName] = useState("");
  useEffect(() => {
    if (ctx.ready)
      task.run(async () => setProjects((await api("projects")).projects));
  }, [ctx.ready]);
  return (
    <div className="studio-page">
      <Heading title="Projects">
        A place for every idea. Keep your files, presentations, and designs together.
      </Heading>
      <form
        className="project-create"
        onSubmit={(event) => {
          event.preventDefault();
          task.run(async () => {
            const result = await api("projects", { name });
            setProjects((current) => [result.project, ...current]);
            setName("");
          });
        }}
      >
        <label className="sr" htmlFor="project-name">
          Project name
        </label>
        <input
          id="project-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          placeholder="Name your project"
          required
        />
        <button
          className="primary"
          disabled={task.busy || !ctx.ready || !name.trim()}
        >
          <Plus size={16} /> Create project
        </button>
      </form>
      <Notice>{task.error}</Notice>
      <div className="library-grid">
        {projects.map((project) => (
          <button
            className="project-card"
            key={project._id}
            onClick={() => {
              ctx.setLibraryProject(project);
              ctx.navigate("library");
            }}
          >
            <span className="feature-icon feature-icon-project"><Folder size={24} strokeWidth={1.6} /></span>
            <h3>{project.name}</h3>
            <p>{project.items?.length || 0} saved items</p>
            <span>
              Open project <ArrowUpRight size={15} />
            </span>
          </button>
        ))}
      </div>
      {ctx.ready && !task.busy && !projects.length && (
        <div className="studio-empty premium-empty">
          <Illustration name="projects" />
          <h3>Your next project starts here.</h3>
          <p>Create a project, then add items from your Library.</p>
          <button className="secondary empty-action" onClick={() => document.getElementById("project-name")?.focus()}><Plus size={15}/> Start a project</button>
        </div>
      )}
    </div>
  );
}

export function Library() {
  const ctx = useApp(),
    task = useTask();
  const [items, setItems] = useState([]),
    [projects, setProjects] = useState([]),
    [filter, setFilter] = useState("all"),
    [preview, setPreview] = useState("");
  useEffect(() => {
    if (ctx.ready)
      task.run(async () => {
        const [library, groups] = await Promise.all([
          api(
            "library" +
              (ctx.libraryProject ? "?project=" + ctx.libraryProject._id : ""),
          ),
          api("projects"),
        ]);
        setItems(library.items);
        setProjects(groups.projects);
      });
  }, [ctx.ready, ctx.libraryProject]);
  const visible = items.filter(
    (item) => filter === "all" || item.kind === filter,
  );
  return (
    <div className="studio-page">
      <Heading title={ctx.libraryProject?.name || "Library"}>
        Your saved documents, images, presentations, websites and games.
      </Heading>
      <div className="library-filters">
        {["all", "document", "image", "website", "slides", "game"].map((kind) => (
          <button
            key={kind}
            aria-pressed={filter === kind}
            onClick={() => setFilter(kind)}
          >
            {kind === "all"
              ? "All items"
              : kind === "game" ? "Games" : kind === "slides" ? "Presentations" : kind === "website"
                ? "Websites"
                : kind === "image"
                  ? "Images"
                  : "Documents"}
          </button>
        ))}
        {ctx.libraryProject && (
          <button onClick={() => ctx.setLibraryProject(null)}>
            View full Library
          </button>
        )}
      </div>
      <Notice>{task.error}</Notice>
      <div className="library-grid">
        {visible.map((item) => (
          <article className="panel library-item" key={item.kind + item.id}>
            {item.kind === "image" ? (
              <img
                className="library-thumb"
                src={"/api/images/" + item.id}
                alt={item.name}
                loading="lazy"
              />
            ) : item.kind === "website" ? (
              <Globe size={28} />
            ) : (
              <Files size={28} />
            )}
            <span className="library-kind">{item.kind}</span>
            <h3>{item.name}</h3>
            <div className="result-actions">
              {item.kind === "game" ? <button onClick={()=>{ctx.setGameAssetId(item.id);ctx.navigate("games");}}>Open game</button> : item.kind === "slides" ? <button onClick={()=>{ctx.setSlideAssetId(item.id);ctx.navigate("slides");}}>Open presentation</button> : item.kind === "document" ? (
                <button onClick={() => ctx.navigate("knowledge")}>
                  Ask document
                </button>
              ) : item.kind === "image" ? (
                <a
                  className="secondary"
                  href={"/api/images/" + item.id + "?download=true"}
                  download
                >
                  Download image
                </a>
              ) : (
                <button
                  disabled={task.busy}
                  onClick={() =>
                    task.run(async () =>
                      setPreview(
                        safeWebsite(
                          (await api("assets/" + item.id)).asset.html,
                        ),
                      ),
                    )
                  }
                >
                  Preview website
                </button>
              )}
            </div>
            {!!projects.length && (
              <label className="field">
                Add to project
                <select
                  value=""
                  disabled={task.busy}
                  onChange={(event) => {
                    const id = event.target.value;
                    if (id)
                      task.run(async () => {
                        await api("projects/" + id + "/items", {
                          kind: item.kind,
                          id: item.id,
                        });
                        ctx.notify("Added to project.");
                      });
                  }}
                >
                  <option value="">Choose project…</option>
                  {projects.map((project) => (
                    <option value={project._id} key={project._id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </article>
        ))}
      </div>
      {ctx.ready && !task.busy && !visible.length && (
        <div className="studio-empty premium-empty">
          <Illustration name="library" />
          <h3>No saved items here yet.</h3>
          <p>
            Keep your documents, images, presentations, and websites in one place.
          </p>
          <button className="secondary empty-action" onClick={() => ctx.navigate("workspace")}>Start creating <ArrowUpRight size={15}/></button>
        </div>
      )}
      {preview && (
        <section className="website-canvas library-preview">
          <div className="canvas-bar">
            <span>Website preview</span>
            <button
              onClick={() =>
                download("prismai-website.html", preview, "text/html")
              }
            >
              Download HTML
            </button>
            <button onClick={() => setPreview("")}>Close preview</button>
          </div>
          <iframe title="Saved website preview" sandbox="" srcDoc={preview} />
        </section>
      )}
    </div>
  );
}
