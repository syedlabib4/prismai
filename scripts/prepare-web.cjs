const fs = require("fs"),
  path = require("path");
const root = path.resolve(__dirname, ".."),
  web = path.join(root, "apps/web");
fs.mkdirSync(path.join(web, "public/vendor"), { recursive: true });
fs.mkdirSync(path.join(web, "app"), { recursive: true });
fs.writeFileSync(
  path.join(web, "app/globals.css"),
  ["style.css", "advanced.css", "modern.css"]
    .map((name) => fs.readFileSync(path.join(root, "dist", name), "utf8"))
    .join("\n") +
    "\n" +
    fs.readFileSync(path.join(web, "components/react.css"), "utf8") + String.fromCharCode(10) + fs.readFileSync(path.join(web, "components/workspace.css"), "utf8"),
);
fs.mkdirSync(path.join(web, "lib"), { recursive: true });
const chart = fs
  .readFileSync(path.join(root, "dist/charts.js"), "utf8")
  .split("window.prismFormattedText=")[0]
  .replace("window.prismChart=function", "export default function chart");
fs.writeFileSync(path.join(web, "lib/chart.js"), chart);
fs.writeFileSync(
  path.join(web, "lib/scene-engine.js"),
  fs
    .readFileSync(path.join(root, "dist/scene-studio.mjs"), "utf8")
    .replace("'./vendor/three.module.js'", "'three'")
    .replace(
      "'./vendor/OrbitControls.js'",
      "'three/addons/controls/OrbitControls.js'",
    )
    .replace("'./vendor/VRButton.js'", "'three/addons/webxr/VRButton.js'"),
);
for (const name of ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "prism-cinematic.png"])
  fs.copyFileSync(
    path.join(root, "dist", name),
    path.join(web, "public", name),
  );
fs.mkdirSync(path.join(web, "public/illustrations"), {recursive:true});
for (const name of ["projects", "library", "creative", "slides", "games", "os-ubuntu", "os-alpine"])
  fs.copyFileSync(path.join(root, "dist/illustrations", name + ".webp"), path.join(web, "public/illustrations", name + ".webp"));
for (const name of ["three.module.js", "three.core.js"])
  fs.copyFileSync(
    path.join(root, "node_modules/three/build", name),
    path.join(web, "public/vendor", name),
  );
for (const [source, target] of [
  ["controls/OrbitControls.js", "OrbitControls.js"],
  ["webxr/VRButton.js", "VRButton.js"],
])
  fs.copyFileSync(
    path.join(root, "node_modules/three/examples/jsm", source),
    path.join(web, "public/vendor", target),
  );
fs.copyFileSync(
  path.join(root, "node_modules/three/LICENSE"),
  path.join(web, "public/vendor/THREE-LICENSE.txt"),
);
console.log(
  "Prepared Next.js styles and public assets. No credentials copied.",
);
