import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

const projects = [
  {
    id: 1,
    title: "BUILT TO BE SEEN.",
    eyebrow: "Custom ironwork / Tampa Bay",
    description: "Premium iron gates crafted for waterfront estates. Every detail designed to last generations.",
    image: "/__mockup/images/gate-entrance-01.jpg",
    stat: "3,200 LBS",
    statLabel: "Pure steel",
  },
  {
    id: 2,
    title: "ENGINEERED FOR EXTREMES.",
    eyebrow: "Coastal railings / St. Petersburg",
    description: "Marine-grade aluminum railings that stand up to salt air and hurricane winds without compromise.",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
    stat: "140 MPH",
    statLabel: "Wind tested",
  },
  {
    id: 3,
    title: "PRECISION AT SCALE.",
    eyebrow: "Ornamental ironwork / Commercial",
    description: "Hand-forged decorative iron that transforms architecture into statement pieces.",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    stat: "287 HOURS",
    statLabel: "Fabrication time",
  },
];

export function EditorialGallery() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeProject = projects[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? projects.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === projects.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-zinc-950">
      {/* Full-bleed image with scrim */}
      <div className="absolute inset-0">
        <img
          src={activeProject.image}
          alt={activeProject.title}
          className="h-full w-full object-cover transition-all duration-700 ease-out"
          style={{ objectPosition: "center" }}
        />
        {/* Left-to-right gradient scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/95 to-zinc-950/40" />
      </div>

      {/* Top navigation bar */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6 lg:px-16">
        <div className="text-2xl font-bold tracking-tight text-zinc-50">
          IRON TRANSFORMATION
        </div>
        <div className="flex items-center gap-8">
          <a
            href="#work"
            className="hidden text-sm font-medium tracking-wide text-zinc-300 transition-colors hover:text-orange-500 md:block"
          >
            GALLERY
          </a>
          <a
            href="#services"
            className="hidden text-sm font-medium tracking-wide text-zinc-300 transition-colors hover:text-orange-500 md:block"
          >
            SERVICES
          </a>
          <a
            href="#contact"
            className="text-sm font-medium tracking-wide text-zinc-300 transition-colors hover:text-orange-500"
          >
            CONTACT
          </a>
        </div>
      </nav>

      {/* Hero content - left aligned with scrim protection */}
      <div className="relative z-10 flex h-[calc(100%-140px)] flex-col justify-between px-8 pb-8 pt-4 lg:px-16 lg:pb-12">
        <div className="max-w-2xl">
          <div className="mb-4 text-sm font-medium tracking-[0.2em] text-orange-500">
            {activeProject.eyebrow}
          </div>
          <h1 className="mb-6 font-['Bebas_Neue'] text-7xl leading-[0.95] tracking-tight text-zinc-50 lg:text-8xl">
            {activeProject.title}
          </h1>
          <p className="mb-10 max-w-xl text-lg leading-relaxed text-zinc-300 lg:text-xl">
            {activeProject.description}
          </p>

          {/* CTAs */}
          <div className="flex flex-wrap gap-4">
            <button className="bg-orange-600 px-8 py-4 text-sm font-bold tracking-wide text-zinc-950 transition-all hover:bg-orange-500">
              GET A QUOTE
            </button>
            <button className="border-2 border-zinc-50 px-8 py-4 text-sm font-bold tracking-wide text-zinc-50 transition-all hover:bg-zinc-50 hover:text-zinc-950">
              VIEW THE WORK
            </button>
          </div>
        </div>

        {/* Bottom control strip */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-t border-zinc-700 pt-6">
          {/* Left: Progress and project info */}
          <div className="flex items-center gap-8">
            <div className="flex items-baseline gap-1">
              <span className="font-['Space_Mono'] text-3xl font-bold text-orange-500">
                {String(activeIndex + 1).padStart(2, "0")}
              </span>
              <span className="font-['Space_Mono'] text-xl text-zinc-600">
                /{String(projects.length).padStart(2, "0")}
              </span>
            </div>
            <div>
              <div className="font-['Space_Mono'] text-2xl font-bold text-zinc-50">
                {activeProject.stat}
              </div>
              <div className="text-sm uppercase tracking-wider text-zinc-500">
                {activeProject.statLabel}
              </div>
            </div>
          </div>

          {/* Center: Thumbnail dots */}
          <div className="flex items-center gap-2">
            {projects.map((project, index) => (
              <button
                key={project.id}
                onClick={() => setActiveIndex(index)}
                className="group relative"
                aria-label={`View project ${index + 1}`}
              >
                <div
                  className={`h-16 w-24 overflow-hidden border-2 transition-all ${
                    index === activeIndex
                      ? "border-orange-500 opacity-100"
                      : "border-zinc-700 opacity-60 hover:opacity-80"
                  }`}
                >
                  <img
                    src={project.image}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </div>
              </button>
            ))}
          </div>

          {/* Right: Navigation arrows */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-50 transition-colors hover:border-orange-500 hover:text-orange-500"
              aria-label="Previous project"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              onClick={handleNext}
              className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-50 transition-colors hover:border-orange-500 hover:text-orange-500"
              aria-label="Next project"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Next slide preview peek on right edge */}
      <div className="pointer-events-none absolute right-0 top-0 z-0 hidden h-full w-32 overflow-hidden opacity-30 lg:block">
        <img
          src={
            projects[(activeIndex + 1) % projects.length].image
          }
          alt=""
          className="h-full w-full object-cover"
          style={{ objectPosition: "left center" }}
        />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent to-zinc-950" />
      </div>
    </div>
  );
}
