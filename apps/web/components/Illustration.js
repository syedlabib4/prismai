"use client";

/** Decorative artwork: the adjacent heading carries the accessible description. */
export default function Illustration({name, compact = false}) {
  return <div className={"illustration-stage" + (compact ? " compact" : "")} aria-hidden="true">
    <img className="premium-illustration" src={"/illustrations/" + name + ".webp"} alt="" width="640" height="640" loading="lazy" decoding="async" draggable="false" />
  </div>;
}
