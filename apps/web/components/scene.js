"use client";
import { useEffect, useRef, useState } from "react";
import {
  api,
  useApp,
  useTask,
  Heading,
  Notice,
  VoiceControls,
  download,
} from "./shared";
export default function Scene() {
  const ctx = useApp(),
    { scene, setScene } = ctx,
    [selected, setSelected] = useState(0),
    [type, setType] = useState("box"),
    [prompt, setPrompt] = useState(""),
    [saved, setSaved] = useState([]),
    [draft, setDraft] = useState(null),
    task = useTask(),
    host = useRef(null);
  const current = scene.objects[selected];
  useEffect(() => {
    if (current) setDraft(structuredClone(current));
    else setDraft(null);
  }, [current]);
  useEffect(() => {
    let disposed = false,
      dispose;
    const node = host.current;
    import("../lib/scene-engine")
      .then((module) => {
        if (!disposed)
          dispose = module.mountScene(node, scene, (index) =>
            setSelected(index),
          );
      })
      .catch(() => {
        if (node) node.textContent = "The 3D renderer could not load.";
      });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, [scene]);
  function patch(fields) {
    if (!current) return;
    setScene({
      ...scene,
      objects: scene.objects.map((o, i) =>
        i === selected ? { ...o, ...fields } : o,
      ),
    });
  }
  function add(shape = type) {
    if (scene.objects.length >= 30) {
      ctx.notify("A scene supports up to 30 objects.");
      return;
    }
    setScene({
      ...scene,
      objects: [
        ...scene.objects,
        {
          id: "object-" + Date.now(),
          type: shape,
          color: "#8874d8",
          position: [0, 0.6, 0],
          scale: [1, 1, 1],
          rotation: [0, 0, 0],
          animation: "none",
        },
      ],
    });
    setSelected(scene.objects.length);
  }
  function apply() {
    if (!draft) return;
    for (const key of ["position", "scale", "rotation"]) {
      const bound = key === "position" ? 20 : key === "scale" ? 8 : 360;
      if (
        draft[key].some(
          (v) =>
            !Number.isFinite(v) ||
            Math.abs(v) > bound ||
            (key === "scale" && v < 0.1),
        )
      ) {
        ctx.notify("Position ±20, scale 0.1–8, rotation ±360.");
        return;
      }
    }
    patch(draft);
  }
  async function list() {
    setSaved((await api("scenes")).scenes);
  }
  return (
    <>
      <Heading title="Create and explore real 3D scenes.">
        WebGL rendering, object transforms, AI scene descriptions, and immersive
        WebXR on compatible hardware.
      </Heading>
      <div className="split">
        <section className="panel">
          <h3 id="scene-name">{scene.name}</h3>
          <div
            id="scene-canvas"
            ref={host}
            style={{ minHeight: 440, overflow: "hidden", borderRadius: 10 }}
          />
          <p className="tiny">
            Drag to orbit · scroll to zoom · click an object to select. Enter VR
            requires a compatible headset and browser.
          </p>
        </section>
        <section className="panel">
          <h3>Scene objects</h3>
          <div className="command-row">
            <select
              id="shape-type"
              aria-label="New object"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              {["box", "sphere", "cylinder", "cone", "torus"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button id="add-object" onClick={() => add()}>
              ＋ Add
            </button>
          </div>
          <label className="field">
            Selected object
            <select
              id="object-list"
              value={selected}
              onChange={(e) => setSelected(+e.target.value)}
            >
              {scene.objects.map((o, i) => (
                <option key={o.id} value={i}>
                  {i + 1}. {o.type}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Color
            <input
              id="object-color"
              type="color"
              value={current?.color || "#8874d8"}
              disabled={!current}
              onChange={(e) => patch({ color: e.target.value })}
            />
          </label>
          <label className="field">
            Animation
            <select
              id="animation"
              value={current?.animation || "none"}
              disabled={!current}
              onChange={(e) => patch({ animation: e.target.value })}
            >
              {["none", "spin", "bounce", "orbit"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <div className="transform-fields">
            {["position", "scale", "rotation"].map((group) => (
              <fieldset key={group}>
                <legend>
                  {group === "rotation" ? "Rotation (degrees)" : group}
                </legend>
                {["X", "Y", "Z"].map((axis, i) => (
                  <label key={axis}>
                    {axis}
                    <input
                      data-transform={group}
                      data-axis={i}
                      aria-label={group + " " + axis}
                      type="number"
                      step="0.1"
                      value={draft?.[group]?.[i] ?? 0}
                      disabled={!current}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          [group]: draft[group].map((v, j) =>
                            j === i ? Number(e.target.value) : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="result-actions">
            <button
              id="remove-object"
              disabled={!current}
              onClick={() => {
                setScene({
                  ...scene,
                  objects: scene.objects.filter((_, i) => i !== selected),
                });
                setSelected(Math.max(0, selected - 1));
              }}
            >
              Remove selected
            </button>
            <button
              className="primary"
              id="apply-transform"
              disabled={!current}
              onClick={apply}
            >
              Apply transforms
            </button>
          </div>
        </section>
      </div>
      <section className="panel react-scene">
        <h3>Describe a scene</h3>
        <label className="field">
          English, Urdu, or Roman Urdu
          <textarea
            id="scene-description"
            maxLength={2000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A red cube next to a blue sphere, both slowly spinning"
          />
        </label>
        <button
          className="primary"
          id="generate-scene"
          disabled={task.busy || !ctx.ready}
          onClick={() =>
            task.run(async () => {
              const result = await api("scene/generate", { prompt });
              setScene(result.scene);
              setSelected(0);
              ctx.notify("Generated scene with " + result.provider + ".");
            })
          }
        >
          {task.busy ? "Generating…" : "Generate scene"}
        </button>
        <Notice>{task.error}</Notice>
        <div className="command-row" style={{ marginTop: 18 }}>
          <button
            id="save-scene"
            disabled={task.busy || !ctx.ready}
            onClick={() =>
              task.run(async () => {
                await api("scenes", { scene });
                ctx.notify("Scene saved to workspace.");
                await list();
              })
            }
          >
            Save to workspace
          </button>
          <button
            id="load-scenes"
            disabled={task.busy || !ctx.ready}
            onClick={() => task.run(list)}
          >
            Load saved scenes
          </button>
          <button
            id="scene-export"
            onClick={() =>
              download(
                "prismai-scene.json",
                JSON.stringify(scene, null, 2),
                "application/json",
              )
            }
          >
            ↓ Scene JSON
          </button>
          <label className="file-button">
            Import scene
            <input
              id="scene-import"
              type="file"
              accept=".json"
              hidden
              onChange={(e) => {
                const file = e.target.files[0];
                if (file)
                  task.run(async () => {
                    if (file.size > 100000)
                      throw Error("Scene JSON must be under 100 KB.");
                    const value = JSON.parse(await file.text());
                    validateScene(value);
                    setScene(value);
                    setSelected(0);
                  });
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <div id="saved-scenes">
          {saved.map((item) => (
            <div className="file-row" key={item._id}>
              <span>
                {item.scene.name}
                <small>{new Date(item.updatedAt).toLocaleString()}</small>
              </span>
              <div className="result-actions">
                <button
                  onClick={() => {
                    setScene(item.scene);
                    setSelected(0);
                  }}
                >
                  Load
                </button>
                <button
                  onClick={() =>
                    task.run(async () => {
                      await api("scenes/" + item._id, undefined, "DELETE");
                      await list();
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <VoiceControls
        onCommand={(command) => {
          const c = command.toLowerCase();
          if (/add|banao|بناؤ|بنائیں|شامل/.test(c)) {
            const shape = /sphere|ball|گیند|گولا/.test(c)
              ? "sphere"
              : /cylinder|سلنڈر/.test(c)
                ? "cylinder"
                : /cone|مخروط/.test(c)
                  ? "cone"
                  : /torus|ring|انگوٹھی/.test(c)
                    ? "torus"
                    : "box";
            add(shape);
            return "Added " + shape + ".";
          }
          if (!current) return "Add or select an object first.";
          const color = /red|laal|lal|لال|سرخ/.test(c)
            ? "#df6579"
            : /blue|neela|nila|نیلا/.test(c)
              ? "#618ed7"
              : /green|hara|سبز|ہرا/.test(c)
                ? "#62b68a"
                : null;
          if (color) {
            patch({ color });
            return "Changed selected object color.";
          }
          if (/stop|pause|ruk|روک|رک/.test(c)) {
            patch({ animation: "none" });
            return "Stopped animation.";
          }
          if (/rotate|spin|ghum|گھم|گھوم/.test(c)) {
            patch({ animation: "spin" });
            return "Started rotation.";
          }
          if (/bounce|jump|uchal|اچھل/.test(c)) {
            patch({ animation: "bounce" });
            return "Started bounce animation.";
          }
          if (/bigger|bara|بڑا/.test(c)) {
            patch({ scale: current.scale.map((v) => Math.min(8, v * 1.3)) });
            return "Increased scale.";
          }
          if (/smaller|chota|چھوٹا/.test(c)) {
            patch({ scale: current.scale.map((v) => Math.max(0.1, v / 1.3)) });
            return "Reduced scale.";
          }
          return "Try add a sphere, cube ka rang laal karo, rotate cube, stop, بڑا کرو, or گھماؤ.";
        }}
      />
    </>
  );
}
function validateScene(scene) {
  if (!scene || !Array.isArray(scene.objects) || scene.objects.length > 30)
    throw Error("A scene supports up to 30 objects.");
  if (!/^#[0-9a-f]{6}$/i.test(scene.background))
    throw Error("Use a valid background color.");
  for (const object of scene.objects) {
    if (
      !["box", "sphere", "cylinder", "cone", "torus"].includes(object.type) ||
      !/^#[0-9a-f]{6}$/i.test(object.color)
    )
      throw Error("Unsupported scene object.");
    for (const [name, min, max] of [
      ["position", -20, 20],
      ["scale", 0.1, 8],
      ["rotation", -360, 360],
    ])
      if (
        !Array.isArray(object[name]) ||
        object[name].length !== 3 ||
        object[name].some(
          (v) =>
            typeof v !== "number" || !Number.isFinite(v) || v < min || v > max,
        )
      )
        throw Error("Transform outside supported bounds.");
    if (!["none", "spin", "bounce", "orbit"].includes(object.animation))
      throw Error("Unsupported animation.");
  }
}
