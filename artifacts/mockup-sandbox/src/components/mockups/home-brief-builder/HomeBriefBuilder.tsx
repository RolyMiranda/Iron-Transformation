import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Menu,
  Phone,
  Ruler,
  X,
} from "lucide-react";
import "../../../ds/iron-transformation-design-system/styles.css";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import "./homebriefbuilder.css";

const projects = [
  {
    name: "Modern driveway gate",
    location: "Clearwater, FL",
    kind: "Gate",
    style: "Modern",
    image: "/__mockup/images/gates-red-steel-driveway.jpg",
    alt: "A custom steel driveway gate installed at a Clearwater home",
  },
  {
    name: "Sculpted iron entry",
    location: "Largo, FL",
    kind: "Entry door",
    style: "Ornamental",
    image: "/__mockup/images/door-hero-verified.jpg",
    alt: "Custom iron and glass entry doors",
  },
  {
    name: "Hand-finished stair rail",
    location: "St. Petersburg, FL",
    kind: "Railing",
    style: "Classic",
    image: "/__mockup/images/railing-staircase-01.jpg",
    alt: "A custom iron stair railing with decorative detail",
  },
];

const workTypes = ["Gate", "Fence", "Railing", "Entry door"];
const styles = ["Modern", "Classic", "Ornamental"];

function HomeBriefBuilder() {
  const [workType, setWorkType] = useState("Gate");
  const [style, setStyle] = useState("Modern");
  const [projectIndex, setProjectIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sent, setSent] = useState(false);

  const project = projects[projectIndex];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(true);
  }

  function moveProject(direction: number) {
    setProjectIndex((index) => (index + direction + projects.length) % projects.length);
  }

  return (
    <div className="brief-home">
      <header className="brief-header">
        <a href="/" className="brief-brand" aria-label="Iron Transformation home">
          <img src="/__mockup/images/logo.png" alt="Iron Transformation" />
        </a>
        <nav className="brief-nav" aria-label="Main navigation">
          <a href="#builder">Plan a project</a>
          <a href="#work">Recent work</a>
          <a href="#process">How it works</a>
        </nav>
        <div className="brief-header-actions">
          <a className="brief-phone" href="tel:+18137972316"><Phone aria-hidden="true" /> <span>813 797 2316</span></a>
          <Button asChild size="sm" className="brief-header-cta">
            <a href="#builder">Start a project <ArrowUpRight aria-hidden="true" /></a>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="brief-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X /> : <Menu />}
          </Button>
        </div>
        {menuOpen && (
          <nav className="brief-mobile-nav" aria-label="Mobile navigation">
            <a href="#builder" onClick={() => setMenuOpen(false)}>Plan a project</a>
            <a href="#work" onClick={() => setMenuOpen(false)}>Recent work</a>
            <a href="#process" onClick={() => setMenuOpen(false)}>How it works</a>
            <a href="tel:+18137972316"><Phone aria-hidden="true" /> Call our team</a>
          </nav>
        )}
      </header>

      <main>
        <section className="brief-stage" id="builder" aria-labelledby="brief-title">
          <div className="brief-stage-heading">
            <div>
              <p className="brief-eyebrow"><span /> Clearwater-made · Tampa Bay installed</p>
              <h1 id="brief-title">Start with what<br /><em>you’re imagining.</em></h1>
              <p className="brief-intro">A good project starts with a conversation. Build a quick visual brief, then our local team will help make it real.</p>
            </div>
            <a className="brief-scroll-link" href="#work">See what we make <ArrowDown aria-hidden="true" /></a>
          </div>

          <div className="brief-workbench">
            <div className="brief-preview">
              <img src={project.image} alt={project.alt} />
              <div className="brief-preview-shade" />
              <div className="brief-preview-topline">
                <span>Design direction</span>
                <span className="brief-preview-number">0{projectIndex + 1} / 03</span>
              </div>
              <div className="brief-preview-caption">
                <span className="brief-preview-marker"><MapPin aria-hidden="true" /> {project.location}</span>
                <h2>{project.name}</h2>
                <p>{project.kind} <i /> {project.style} finish</p>
              </div>
              <div className="brief-preview-controls" aria-label="Browse project references">
                <Button type="button" variant="outline" size="icon" onClick={() => moveProject(-1)} aria-label="Previous project reference"><ChevronLeft /></Button>
                <Button type="button" variant="outline" size="icon" onClick={() => moveProject(1)} aria-label="Next project reference"><ChevronRight /></Button>
              </div>
            </div>

            <div className="brief-builder-panel">
              <div className="brief-panel-top">
                <div>
                  <span className="brief-kicker">Your project brief</span>
                  <h2>Let’s shape the idea.</h2>
                </div>
                <span className="brief-step-count">01 <i>—</i> 03</span>
              </div>

              <div className="brief-form-fields">
                <fieldset>
                  <legend><span>01</span> What are we making?</legend>
                  <div className="brief-choice-grid brief-type-options">
                    {workTypes.map((type) => (
                      <Button key={type} type="button" variant={workType === type ? "default" : "outline"} className="brief-choice" aria-pressed={workType === type} onClick={() => setWorkType(type)}>
                        {type}
                      </Button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend><span>02</span> What feels like you?</legend>
                  <div className="brief-choice-grid">
                    {styles.map((item) => (
                      <Button key={item} type="button" variant={style === item ? "default" : "outline"} className="brief-style-choice" aria-pressed={style === item} onClick={() => setStyle(item)}>
                        <span className={`brief-style-mark brief-style-${item.toLowerCase()}`} aria-hidden="true" />
                        {item}
                      </Button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend><span>03</span> A few starting details</legend>
                  <div className="brief-detail-grid">
                    <label>
                      <span>Your ZIP code</span>
                      <Input name="zip" placeholder="33755" inputMode="numeric" autoComplete="postal-code" />
                    </label>
                    <label>
                      <span>Approx. opening width</span>
                      <div className="brief-measure-input"><Input name="width" placeholder="12" inputMode="decimal" /><span>ft <Ruler aria-hidden="true" /></span></div>
                    </label>
                  </div>
                </fieldset>
              </div>

              {sent ? (
                <div className="brief-success" role="status">
                  <span><Check aria-hidden="true" /></span>
                  <div><strong>Your idea is in motion.</strong><p>We’ll reach out to learn more about your {workType.toLowerCase()} project.</p></div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="brief-contact-form">
                  <div className="brief-contact-fields">
                    <label><span>Name</span><Input name="name" placeholder="Your name" autoComplete="name" required /></label>
                    <label><span>Phone or email</span><Input name="contact" placeholder="How can we reach you?" required /></label>
                  </div>
                  <Button type="submit" className="brief-submit">Send my project brief <ArrowRight aria-hidden="true" /></Button>
                  <p className="brief-privacy-note">No obligation. Just a first step with a real person.</p>
                </form>
              )}
            </div>
          </div>
          <div className="brief-stage-footnote">
            <span><i /> One team from first sketch to final fit</span>
            <span>Custom ironwork · Clearwater, Florida</span>
          </div>
        </section>

        <section className="brief-work-section" id="work" aria-labelledby="brief-work-title">
          <div className="brief-work-heading">
            <div>
              <p className="brief-eyebrow">Made for real places</p>
              <h2 id="brief-work-title">A few ideas, already out in the world.</h2>
            </div>
            <a href="/portfolio">Explore all projects <ArrowUpRight aria-hidden="true" /></a>
          </div>
          <div className="brief-work-strip">
            {projects.map((item, index) => (
              <button className="brief-work-card" key={item.name} type="button" onClick={() => { setProjectIndex(index); setWorkType(item.kind === "Entry door" ? "Entry door" : item.kind); setStyle(item.style); document.getElementById("builder")?.scrollIntoView({ behavior: "smooth" }); }}>
                <span className="brief-card-image"><img src={item.image} alt={item.alt} loading="lazy" /><span className="brief-card-action">Use as a reference <ArrowUpRight aria-hidden="true" /></span></span>
                <span className="brief-card-copy"><span>{item.location}</span><strong>{item.name}</strong><i>{item.kind} · {item.style}</i></span>
              </button>
            ))}
          </div>
        </section>

        <section className="brief-process" id="process" aria-labelledby="brief-process-title">
          <div className="brief-process-art">
            <img src="/__mockup/images/showroom-clean.png" alt="A selection of custom iron gates and doors in the Iron Transformation showroom" loading="lazy" />
            <span>BUILT HERE. FITTED HERE.</span>
          </div>
          <div className="brief-process-copy">
            <p className="brief-eyebrow">A clear path forward</p>
            <h2 id="brief-process-title">Good work starts with listening.</h2>
            <p>From the first idea to the final installation, one local team keeps the details connected.</p>
            <ol>
              <li><span>01</span><div><strong>Share the starting point</strong><p>Send us a rough idea, reference, or a photo of your space.</p></div></li>
              <li><span>02</span><div><strong>Work through the details</strong><p>We’ll review dimensions, materials, and what the site needs.</p></div></li>
              <li><span>03</span><div><strong>Make it yours</strong><p>Approve the plan, then our team fabricates and installs it.</p></div></li>
            </ol>
            <a href="#builder">Start your project brief <ArrowRight aria-hidden="true" /></a>
          </div>
        </section>
      </main>

      <footer className="brief-footer">
        <a href="/" className="brief-brand" aria-label="Iron Transformation home"><img src="/__mockup/images/logo.png" alt="Iron Transformation" /></a>
        <p>Custom ironwork, made in Clearwater, Florida.</p>
        <a href="tel:+18137972316"><Phone aria-hidden="true" /> Talk with our team</a>
      </footer>
    </div>
  );
}

export default HomeBriefBuilder;
