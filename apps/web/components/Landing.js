"use client";
import { useEffect } from "react";
import BrandMark from "./BrandMark";
import { ArrowUpRight, ArrowRight, Check, ShieldCheck, Files, ChartColumn, Monitor, ArrowLeftRight, Sparkles, Plus } from "lucide-react";

const workflows = [
  { icon: ArrowLeftRight, title: "See another perspective.", text: "Ask several models the same question. Read their responses together and inspect the differences.", route: "compare", kind: "comparison" },
  { icon: Files, title: "Bring your own evidence.", text: "Ask questions about approved documents, then follow citations back to the retrieved passages.", route: "knowledge", kind: "documents" },
  { icon: ChartColumn, title: "Make sense of your data.", text: "Upload a dataset, choose what to measure, and explore charts alongside computed statistics.", route: "analytics", kind: "chart" },
  { icon: ShieldCheck, title: "Review before you rely.", text: "Mask sensitive inputs and use calculation checks and source review to examine important answers.", route: "verification", kind: "review" },
];

function ProductPreview() {
  return (
    <div className="product-preview" aria-label="Illustrative PrismAI model comparison">
      <div className="preview-sidebar">
        <div className="preview-brand"><BrandMark size={24} /> PrismAI</div>
        <span className="preview-new"><Plus size={14} /> New conversation</span>
        <span className="preview-selected"><ArrowLeftRight size={14} /> Compare models</span>
        <span><Files size={14} /> My documents</span>
        <span><ChartColumn size={14} /> Analytics</span>
        <span><ShieldCheck size={14} /> Verification</span>
      </div>
      <div className="preview-workspace">
        <div className="preview-toolbar"><span><Sparkles size={14} /> Model comparison</span><small>Illustrative example</small></div>
        <div className="preview-question">How should I evaluate a multi-model AI system?</div>
        <div className="preview-responses">
          <article><div><span className="model-mark">A</span> Response A</div><p>Compare answer accuracy, response time, and cost using the same set of questions.</p><p>Keep a separate test set for the final evaluation.</p></article>
          <article><div><span className="model-mark second">B</span> Response B</div><p>Include verification precision and recall, then measure how reliably each workflow completes.</p><p>Record failures alongside successful responses.</p></article>
        </div>
        <div className="preview-evidence"><ShieldCheck size={17} /><span>Next step<strong>Review claims against your evaluation protocol.</strong></span><ArrowUpRight size={17} /></div>
        <div className="preview-input">Ask a follow-up question<span>↑</span></div>
      </div>
    </div>
  );
}

function WorkflowVisual({ kind }) {
  if (kind === "comparison") return <div className="workflow-visual mini-compare"><span className="mini-prompt">One question</span><div>{["Model A", "Model B", "Model C"].map((m) => <div className="mini-response" key={m}><strong>{m}</strong><i /><i /><i /></div>)}</div><p><ArrowLeftRight size={14} /> Compare the reasoning</p></div>;
  if (kind === "documents") return <div className="workflow-visual document-visual"><div className="document-sheet"><Files size={26} /><strong>Project notes.pdf</strong><i /><i /><i /></div><div className="citation-card"><span>Source passage · [1]</span><p>The launch plan includes a review of the source material.</p><Check size={16} /></div></div>;
  if (kind === "chart") return <div className="workflow-visual chart-visual"><div className="chart-caption"><span>Monthly sales · example</span><strong>Explore the trend</strong></div><div className="demo-bars">{[36,52,45,66,59,82,95].map((h,i)=><div key={i} style={{"--bar-height":h+"%"}} />)}</div><div className="chart-months"><span>Jan</span><span>Apr</span><span>Jul</span></div></div>;
  return <div className="workflow-visual review-visual"><div><span>Input privacy</span><strong>Mask sensitive text</strong><ShieldCheck size={22} /></div><div><span>Calculation check</span><strong>17 × 23 = 391</strong><Check size={22} /></div><div><span>Source review</span><strong>Inspect cited passages</strong><Files size={22} /></div></div>;
}

export default function Landing() {
  useEffect(() => {
    const oldRoutes = ["workspace","compare","knowledge","analytics","privacy","verification","environments"];
    if (oldRoutes.includes(location.hash.slice(1))) location.replace("/chat/" + location.hash);
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("revealed"); observer.unobserve(entry.target); }
    }), { threshold: .12 });
    document.querySelectorAll(".marketing-reveal").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return (
    <div className="marketing">
      <nav className="marketing-nav" aria-label="Main navigation">
        <a className="marketing-brand" href="/" aria-label="PrismAI home"><BrandMark /><span className="prism-wordmark">PrismAI</span></a>
        <div className="marketing-links"><a href="#workflows">Workflows</a><a href="#approach">Our approach</a><a href="#questions">FAQs</a></div>
        <a className="marketing-cta" href="/chat/">Open workspace <ArrowUpRight size={16} /></a>
      </nav>
      <main className="marketing-main">
        <section className="marketing-hero">
          <div className="marketing-kicker"><span /> A workspace for curious minds</div>
          <h1>More perspectives.<br /><span>Better questions.</span></h1>
          <p>Talk to multiple AI models, work with your sources, and explore your data. Give every idea the room to develop.</p>
          <div className="marketing-actions"><a className="marketing-cta" href="/chat/">Start a conversation <ArrowRight size={18} /></a><a className="marketing-secondary" href="#product">Explore the workspace <span>↓</span></a></div>
          <div className="hero-product" id="product"><div className="preview-orbit" aria-hidden="true" /><ProductPreview /></div>
          <div className="provider-strip"><span>Connected through</span>{["Groq","OpenRouter","Mistral","Cloudflare","Google"].map(p=><strong key={p}>{p}</strong>)}</div>
        </section>
        <section className="marketing-section" id="workflows">
          <div className="marketing-section-head marketing-reveal"><span className="marketing-kicker">FROM QUESTION TO UNDERSTANDING</span><h2>A conversation is<br />just the beginning.</h2><p>Move between models, documents, and analysis as your work develops.</p></div>
          <div className="workflow-grid">{workflows.map(({icon:Icon,...item})=><a className="workflow-card marketing-reveal" href={"/chat/#"+item.route} key={item.route}><WorkflowVisual kind={item.kind}/><div className="workflow-copy"><Icon size={22}/><h3>{item.title}</h3><p>{item.text}</p><span className="workflow-link">Explore workflow <ArrowUpRight size={16}/></span></div></a>)}</div>
        </section>
        <section className="approach-section marketing-reveal" id="approach">
          <div><span className="marketing-kicker">THE PRISM APPROACH</span><h2>Keep the evidence<br />in the conversation.</h2><p>PrismAI brings model selection and answer review into the same workflow, so you can inspect how a response was produced and what supports it.</p><a className="marketing-secondary" href="/chat/#verification">Explore answer verification <ArrowUpRight size={16}/></a></div>
          <div className="approach-flow">{[["01","Select","Choose a model or use adaptive selection."],["02","Compare","Read multiple perspectives when the task calls for it."],["03","Review","Check calculations and inspect source support."]].map(([n,h,t])=><article key={n}><span>{n}</span><div><h3>{h}</h3><p>{t}</p></div></article>)}</div>
        </section>
        <section className="linux-callout marketing-reveal"><Monitor size={32}/><div><h3>Your Linux workspace, a browser tab away.</h3><p>Launch supported desktop templates when a Linux host is connected.</p></div><a className="marketing-secondary" href="/chat/#environments">Explore desktops <ArrowUpRight size={16}/></a></section>
        <section className="faq-section marketing-reveal" id="questions"><div><span className="marketing-kicker">A FEW THINGS TO KNOW</span><h2>Before you begin.</h2></div><div>{[
          ["Can I choose which model responds?","Yes. Choose an available model directly, use adaptive selection, or open comparison to request several responses. Availability depends on provider access and quota."],
          ["How does document Q&A work?","Upload approved documents in the knowledge base. PrismAI retrieves relevant passages and includes citations so you can inspect the source material."],
          ["What happens to sensitive information?","PrismAI automatically masks supported sensitive text before external model requests. Review what you share and inspect the privacy settings for the active workflow."],
          ["Does verification guarantee a correct answer?","Verification helps you examine calculations and source support. Model responses and automated reviews can contain errors, so important conclusions need independent checking."]
        ].map(([q,a])=><details key={q}><summary>{q}<Plus size={17}/></summary><p>{a}</p></details>)}</div></section>
        <section className="marketing-finale marketing-reveal"><img src="/prism-cinematic.png" alt="" loading="lazy"/><div><span className="marketing-kicker">MAKE ROOM FOR YOUR NEXT IDEA</span><h2>Where will your<br />questions take you?</h2><a className="marketing-cta" href="/chat/">Open PrismAI <ArrowUpRight size={18}/></a></div></section>
      </main>
      <footer className="marketing-footer"><a className="marketing-brand" href="/" aria-label="PrismAI home"><BrandMark /><span className="prism-wordmark">PrismAI</span></a><span>Your connected AI workspace</span><a href="/chat/#privacy">Privacy controls</a><a href="/chat/#knowledge">Knowledge base</a></footer>
    </div>
  );
}
