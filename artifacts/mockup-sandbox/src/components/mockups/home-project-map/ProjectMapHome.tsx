import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  X,
} from "lucide-react";
import "../../../ds/iron-transformation-design-system/styles.css";
import "../../../ds/iron-transformation-design-system/mockups/Current.css";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import "./projectmaphome.css";

type WorkType = "Gate" | "Railings" | "Entry doors" | "Fencing";

type Project = {
  id: number;
  title: string;
  city: string;
  type: WorkType;
  material: string;
  style: string;
  image: string;
  alt: string;
  x: number;
  y: number;
};

const projects: Project[] = [
  {
    id: 1,
    title: "Modern driveway gate",
    city: "Clearwater",
    type: "Gate",
    material: "Steel",
    style: "Modern lines",
    image: "/__mockup/images/gates-red-steel-driveway.jpg",
    alt: "Custom steel driveway gate at a Clearwater home",
    x: 30,
    y: 34,
  },
  {
    id: 2,
    title: "Garden walk gate",
    city: "Safety Harbor",
    type: "Gate",
    material: "Wrought iron",
    style: "Classic scrollwork",
    image: "/__mockup/images/gates-red-steel-pedestrian.jpg",
    alt: "Wrought iron pedestrian garden gate",
    x: 45,
    y: 21,
  },
  {
    id: 3,
    title: "Sculptural entry gate",
    city: "Largo",
    type: "Gate",
    material: "Steel",
    style: "Ornamental",
    image: "/__mockup/images/gate-hero-verified.jpg",
    alt: "Ornamental custom iron entry gate",
    x: 39,
    y: 58,
  },
  {
    id: 4,
    title: "Coastal stair railing",
    city: "St. Petersburg",
    type: "Railings",
    material: "Powder-coated iron",
    style: "Hand finished",
    image: "/__mockup/images/railing-staircase-01.jpg",
    alt: "Custom iron stair railing with decorative detail",
    x: 27,
    y: 79,
  },
  {
    id: 5,
    title: "Glass and iron entry",
    city: "Tampa",
    type: "Entry doors",
    material: "Iron + glass",
    style: "Double entry",
    image: "/__mockup/images/door-hero-verified.jpg",
    alt: "Custom iron and glass double entry doors",
    x: 72,
    y: 48,
  },
  {
    id: 6,
    title: "Made-to-measure boundary",
    city: "Oldsmar",
    type: "Fencing",
    material: "Steel",
    style: "Clean profile",
    image: "/__mockup/images/showroom-v5-fencing.webp",
    alt: "Custom iron boundary fencing",
    x: 56,
    y: 34,
  },
];

const projectTypes = ["All work", "Gates", "Railings", "Entry doors", "Fencing"] as const;

function ProjectMapHome() {
  const [selectedId, setSelectedId] = useState(1);
  const [activeType, setActiveType] = useState<(typeof projectTypes)[number]>("All work");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [service, setService] = useState("Gate");
  const [quoteSent, setQuoteSent] = useState(false);

  const visibleProjects = projects.filter(
    (project) => activeType === "All work" || (activeType === "Gates" ? project.type === "Gate" : project.type === activeType),
  );
  const selectedProject =
    visibleProjects.find((project) => project.id === selectedId) ?? visibleProjects[0];

  function handleQuoteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuoteSent(true);
  }

  return (
    <div className="project-atlas">
      <header className="project-atlas-header">
        <a className="project-atlas-brand" href="/" aria-label="Iron Transformation home">
          <img src="/__mockup/images/logo.png" alt="Iron Transformation" />
        </a>
        <nav className="project-atlas-nav" aria-label="Main navigation">
          <a href="#projects">Completed work</a>
          <a href="/services">Our services</a>
          <a href="/about">About us</a>
          <a href="/contact">Contact</a>
        </nav>
        <div className="project-atlas-header-actions">
          <a className="project-atlas-call" href="tel:+18137972316">
            <Phone aria-hidden="true" /> <span>+1 813 797 2316</span>
          </a>
          <Button asChild className="project-atlas-quote-button">
            <a href="#quote">Get a free estimate <ArrowRight aria-hidden="true" /></a>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="project-atlas-menu-button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X /> : <Menu />}
          </Button>
        </div>
        {mobileMenuOpen && (
          <nav className="project-atlas-mobile-nav" aria-label="Mobile navigation">
            <a href="#projects" onClick={() => setMobileMenuOpen(false)}>Completed work</a>
            <a href="/services" onClick={() => setMobileMenuOpen(false)}>Our services</a>
            <a href="/about" onClick={() => setMobileMenuOpen(false)}>About us</a>
            <a href="/contact" onClick={() => setMobileMenuOpen(false)}>Contact</a>
            <a className="project-atlas-mobile-quote" href="#quote" onClick={() => setMobileMenuOpen(false)}>
              Request a quote <ArrowUpRight aria-hidden="true" />
            </a>
          </nav>
        )}
      </header>

      <main>
        <section className="project-atlas-intro">
          <div className="project-atlas-intro-copy">
            <p className="project-atlas-eyebrow"><span /> Local work. Built to belong.</p>
            <h1>Made for the places<br /><em>we call home.</em></h1>
            <p className="project-atlas-intro-description">
              Explore custom ironwork installed across Tampa Bay. Every pin marks a real project,
              made and fitted by our Clearwater team.
            </p>
          </div>
          <a className="project-atlas-jump-link" href="#projects">
            Explore completed projects <ArrowRight aria-hidden="true" />
          </a>
        </section>

        <section id="projects" className="project-atlas-work" aria-labelledby="project-atlas-work-title">
          <div className="project-atlas-work-heading">
            <div>
              <p className="project-atlas-eyebrow">The project map · Tampa Bay, Florida</p>
              <h2 id="project-atlas-work-title">Good work, close to home.</h2>
            </div>
            <p className="project-atlas-work-count"><strong>06</strong> featured installations</p>
          </div>

          <div className="project-atlas-filters" role="group" aria-label="Filter projects by type">
            {projectTypes.map((type) => (
              <Button
                key={type}
                type="button"
                variant={activeType === type ? "default" : "outline"}
                className={`project-atlas-filter${activeType === type ? " is-active" : ""}`}
                onClick={() => {
                  setActiveType(type);
                  const firstMatch = projects.find(
                    (project) => type === "All work" || (type === "Gates" ? project.type === "Gate" : project.type === type),
                  );
                  if (firstMatch) setSelectedId(firstMatch.id);
                }}
                aria-pressed={activeType === type}
              >
                {type}
              </Button>
            ))}
            <span className="project-atlas-filter-note"><MapPin aria-hidden="true" /> Select a marker to see the work</span>
          </div>

          <div className="project-atlas-explorer">
            <div className="project-atlas-map" role="img" aria-label="Illustrated project map of Tampa Bay with six completed installation locations">
              <svg className="project-atlas-map-art" viewBox="0 0 900 620" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <path className="atlas-water-shape" d="M0 0h900v620H0z" />
                <path className="atlas-bay" d="M0 0h267c25 45 30 77 22 118-8 42-31 67-18 111 14 44 63 62 50 108-12 42-58 55-47 106 8 39 36 64 29 101H0z" />
                <path className="atlas-island" d="M196 411c30 14 42 37 43 67 0 22-7 45-22 62-7-33-29-48-32-79-2-20 1-36 11-50z" />
                <path className="atlas-island" d="M238 535c24 13 38 33 42 58h-50c-7-19-13-40 8-58z" />
                <g className="atlas-major-roads">
                  <path d="M104 514C234 451 323 405 426 346S646 224 829 159" />
                  <path d="M295 10c12 92 35 168 71 239s74 136 128 199 118 113 198 162" />
                  <path d="M44 315c136 15 240 33 335 34s190-12 287-32 166-50 234-76" />
                  <path d="M117 86c112 48 203 78 298 89s187 7 279-17 154-56 206-92" />
                </g>
                <g className="atlas-minor-roads">
                  <path d="M249 122 541 86M219 185l348-49M255 246l408-56M300 294l450-54M287 381l480-85M312 439l475-91M342 500l442-92" />
                  <path d="m365 98 8 380M435 103l16 414M510 99l24 402M586 85l30 394M664 65l39 390M732 42l47 361" />
                </g>
                <g className="atlas-map-labels">
                  <text x="77" y="130">CLEARWATER</text>
                  <text x="105" y="267">ST. PETERSBURG</text>
                  <text x="536" y="175">SAFETY HARBOR</text>
                  <text x="515" y="300">OLDSMAR</text>
                  <text x="554" y="424">TAMPA</text>
                  <text x="345" y="468">LARGO</text>
                  <text className="atlas-water-label" x="47" y="378">GULF OF MEXICO</text>
                  <text className="atlas-water-label" x="230" y="317">TAMPA BAY</text>
                </g>
              </svg>
              <div className="project-atlas-map-topline">
                <span><i /> Tampa Bay service area</span>
                <span>28.0° N&nbsp; / &nbsp;82.5° W</span>
              </div>
              {visibleProjects.map((project) => (
                <Button
                  key={project.id}
                  type="button"
                  variant="outline"
                  size="icon"
                  className={`project-atlas-pin${selectedProject?.id === project.id ? " is-active" : ""}`}
                  style={{ left: `${project.x}%`, top: `${project.y}%` }}
                  onClick={() => setSelectedId(project.id)}
                  aria-label={`Show ${project.title} in ${project.city}`}
                  aria-pressed={selectedProject?.id === project.id}
                >
                  <MapPin aria-hidden="true" />
                  <span>{String(project.id).padStart(2, "0")}</span>
                </Button>
              ))}
              <div className="project-atlas-map-legend">
                <span className="project-atlas-legend-dot" /> Completed installation
              </div>
            </div>

            {selectedProject && (
              <article className="project-atlas-feature">
                <div className="project-atlas-feature-image">
                  <img src={selectedProject.image} alt={selectedProject.alt} />
                  <span className="project-atlas-feature-number">PROJECT {String(selectedProject.id).padStart(2, "0")}</span>
                </div>
                <div className="project-atlas-feature-copy">
                  <p className="project-atlas-card-location"><MapPin aria-hidden="true" /> {selectedProject.city}, FL</p>
                  <h3>{selectedProject.title}</h3>
                  <p className="project-atlas-card-type">{selectedProject.type} <span>·</span> {selectedProject.material}</p>
                  <p className="project-atlas-card-style">{selectedProject.style}</p>
                  <a href="/portfolio">View project details <ArrowUpRight aria-hidden="true" /></a>
                </div>
                <div className="project-atlas-feature-footer">
                  <span>Designed, fabricated &amp; installed by one local team</span>
                  <ArrowRight aria-hidden="true" />
                </div>
              </article>
            )}
          </div>

          <div className="project-atlas-project-strip" aria-label="Featured installations">
            {visibleProjects.map((project) => (
              <Button
                type="button"
                variant="ghost"
                className={`project-atlas-project-row${selectedProject?.id === project.id ? " is-active" : ""}`}
                key={project.id}
                onClick={() => setSelectedId(project.id)}
                aria-pressed={selectedProject?.id === project.id}
              >
                <span className="project-atlas-row-index">{String(project.id).padStart(2, "0")}</span>
                <span className="project-atlas-row-name">{project.title}<small>{project.city}</small></span>
                <ArrowUpRight aria-hidden="true" />
              </Button>
            ))}
          </div>
          <div className="project-atlas-work-foot">
            <span>Thoughtful ironwork, rooted in the neighborhood.</span>
            <a href="/portfolio">Browse all completed work <ArrowRight aria-hidden="true" /></a>
          </div>
        </section>

        <section className="project-atlas-quote" id="quote" aria-labelledby="project-atlas-quote-title">
          <div className="project-atlas-quote-copy">
            <p className="project-atlas-eyebrow">Your project, next</p>
            <h2 id="project-atlas-quote-title">Let’s make something<br /><em>that feels like yours.</em></h2>
            <p>Start with the basics. A local specialist will help you figure out the rest—no plans required.</p>
          </div>
          <form className="project-atlas-quote-form" onSubmit={handleQuoteSubmit}>
            {quoteSent ? (
              <div className="project-atlas-quote-success" role="status">
                <span><Check aria-hidden="true" /></span>
                <div>
                  <strong>You’re on your way.</strong>
                  <p>Your request is ready for our local team. We’ll be in touch to learn more.</p>
                </div>
              </div>
            ) : (
              <>
                <div className="project-atlas-form-heading">
                  <span>FREE PROJECT ESTIMATE</span>
                  <ChevronDown aria-hidden="true" />
                </div>
                <label>
                  <span>Your name</span>
                  <Input name="name" placeholder="Full name" required autoComplete="name" />
                </label>
                <label>
                  <span>Best way to reach you</span>
                  <Input name="contact" placeholder="Phone or email" required />
                </label>
                <label>
                  <span>What are you dreaming up?</span>
                  <Select value={service} onValueChange={setService}>
                    <SelectTrigger aria-label="Project type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Gate">A custom gate</SelectItem>
                      <SelectItem value="Fencing">Fencing</SelectItem>
                      <SelectItem value="Railings">Railings</SelectItem>
                      <SelectItem value="Entry doors">An iron entry door</SelectItem>
                      <SelectItem value="Other">Something else</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <Button type="submit" className="project-atlas-submit">
                  Start my estimate <ArrowRight aria-hidden="true" />
                </Button>
                <p className="project-atlas-form-note">No obligation. Just a good place to start.</p>
              </>
            )}
          </form>
        </section>

        <footer className="project-atlas-footer">
          <a className="project-atlas-footer-brand" href="/" aria-label="Iron Transformation home">
            <img src="/__mockup/images/logo.png" alt="Iron Transformation" />
          </a>
          <p>Custom ironwork, made in Clearwater, Florida.</p>
          <a href="#projects">Back to the map <ArrowUpRight aria-hidden="true" /></a>
        </footer>
      </main>
    </div>
  );
}

export default ProjectMapHome;
