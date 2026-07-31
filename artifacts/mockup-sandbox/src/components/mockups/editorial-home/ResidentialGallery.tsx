import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { useState } from "react";

const testimonials = [
  {
    id: 1,
    quote: "Our backyard feels like a private resort now. The kids play safely, and every neighbor asks where we got our gate.",
    author: "Jennifer & Michael Torres",
    location: "Safety Harbor, FL",
    image: "/__mockup/images/residential-backyard-gate-cream.jpg",
    beforeAfter: "BEFORE: Chain-link fence / AFTER: Custom iron gateway",
    benefit: "LIFETIME WARRANTY",
    benefitDetail: "Never paint again",
  },
  {
    id: 2,
    quote: "They installed everything in under two days. No mess, no drama. Our home value went up $18,000 according to our appraiser.",
    author: "David Chen",
    location: "St. Petersburg, FL",
    image: "/__mockup/images/residential-porch-railings-black.jpg",
    beforeAfter: "BEFORE: Wood railings / AFTER: Powder-coated iron",
    benefit: "INSTALLED IN 2 DAYS",
    benefitDetail: "Minimal disruption",
  },
  {
    id: 3,
    quote: "We wanted security without feeling like a fortress. Iron Transformation nailed it—elegant, strong, and the kids can't climb it.",
    author: "Rebecca Patel",
    location: "Tampa, FL",
    image: "/__mockup/images/residential-driveway-gate-bronze.jpg",
    beforeAfter: "BEFORE: Open driveway / AFTER: Smart-access gate",
    benefit: "100% CUSTOM",
    benefitDetail: "Designed for your home",
  },
];

export function ResidentialGallery() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeTestimonial = testimonials[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#FAF8F5]">
      {/* Full-bleed image with warm scrim */}
      <div className="absolute inset-0">
        <img
          src={activeTestimonial.image}
          alt={activeTestimonial.author}
          className="h-full w-full object-cover transition-all duration-700 ease-out"
          style={{ objectPosition: "center" }}
        />
        {/* Warm cream-to-transparent gradient scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F5] via-[#FAF8F5]/97 to-[#FAF8F5]/30" />
      </div>

      {/* Top navigation bar */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6 lg:px-16">
        <div className="text-2xl font-bold tracking-tight text-[#2C2420]">
          IRON TRANSFORMATION
        </div>
        <div className="flex items-center gap-8">
          <a
            href="#gallery"
            className="hidden text-sm font-medium tracking-wide text-[#5C534D] transition-colors hover:text-[#C17A3A] md:block"
          >
            GALLERY
          </a>
          <a
            href="#process"
            className="hidden text-sm font-medium tracking-wide text-[#5C534D] transition-colors hover:text-[#C17A3A] md:block"
          >
            PROCESS
          </a>
          <a
            href="#quote"
            className="text-sm font-medium tracking-wide text-[#5C534D] transition-colors hover:text-[#C17A3A]"
          >
            FREE QUOTE
          </a>
        </div>
      </nav>

      {/* Hero content - left aligned with testimonial focus */}
      <div className="relative z-10 flex h-[calc(100%-140px)] flex-col justify-between px-8 pb-8 pt-4 lg:px-16 lg:pb-12">
        <div className="max-w-2xl">
          {/* 5-star rating */}
          <div className="mb-4 flex items-center gap-2">
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className="h-5 w-5 fill-[#C17A3A] text-[#C17A3A]"
              />
            ))}
            <span className="ml-1 text-sm font-medium text-[#5C534D]">
              Rated 5.0 by 247 homeowners
            </span>
          </div>

          {/* Before/After label */}
          <div className="mb-3 text-sm font-bold tracking-[0.2em] text-[#C17A3A]">
            {activeTestimonial.beforeAfter}
          </div>

          {/* Testimonial quote */}
          <blockquote className="mb-6 font-['Instrument_Serif'] text-5xl leading-[1.1] tracking-tight text-[#2C2420] lg:text-6xl">
            "{activeTestimonial.quote}"
          </blockquote>

          {/* Author */}
          <div className="mb-10">
            <div className="text-lg font-bold text-[#2C2420]">
              {activeTestimonial.author}
            </div>
            <div className="text-base text-[#5C534D]">
              {activeTestimonial.location}
            </div>
          </div>

          {/* CTAs */}
          <div className="flex flex-wrap gap-4">
            <button className="bg-[#C17A3A] px-8 py-4 text-sm font-bold tracking-wide text-white transition-all hover:bg-[#A66A2F]">
              GET YOUR FREE QUOTE
            </button>
            <button className="border-2 border-[#2C2420] px-8 py-4 text-sm font-bold tracking-wide text-[#2C2420] transition-all hover:bg-[#2C2420] hover:text-white">
              SEE MORE TRANSFORMATIONS
            </button>
          </div>
        </div>

        {/* Bottom control strip */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-t border-[#E0D5CC] pt-6">
          {/* Left: Progress and benefit info */}
          <div className="flex items-center gap-8">
            <div className="flex items-baseline gap-1">
              <span className="font-['Space_Mono'] text-3xl font-bold text-[#C17A3A]">
                {String(activeIndex + 1).padStart(2, "0")}
              </span>
              <span className="font-['Space_Mono'] text-xl text-[#B0A89F]">
                /{String(testimonials.length).padStart(2, "0")}
              </span>
            </div>
            <div>
              <div className="font-['Space_Mono'] text-2xl font-bold text-[#2C2420]">
                {activeTestimonial.benefit}
              </div>
              <div className="text-sm uppercase tracking-wider text-[#5C534D]">
                {activeTestimonial.benefitDetail}
              </div>
            </div>
          </div>

          {/* Center: Thumbnail dots */}
          <div className="flex items-center gap-2">
            {testimonials.map((testimonial, index) => (
              <button
                key={testimonial.id}
                onClick={() => setActiveIndex(index)}
                className="group relative"
                aria-label={`View testimonial ${index + 1}`}
              >
                <div
                  className={`h-16 w-24 overflow-hidden border-2 transition-all ${
                    index === activeIndex
                      ? "border-[#C17A3A] opacity-100"
                      : "border-[#E0D5CC] opacity-60 hover:opacity-80"
                  }`}
                >
                  <img
                    src={testimonial.image}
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
              className="flex h-12 w-12 items-center justify-center border border-[#E0D5CC] text-[#2C2420] transition-colors hover:border-[#C17A3A] hover:text-[#C17A3A]"
              aria-label="Previous testimonial"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              onClick={handleNext}
              className="flex h-12 w-12 items-center justify-center border border-[#E0D5CC] text-[#2C2420] transition-colors hover:border-[#C17A3A] hover:text-[#C17A3A]"
              aria-label="Next testimonial"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Next slide preview peek on right edge */}
      <div className="pointer-events-none absolute right-0 top-0 z-0 hidden h-full w-32 overflow-hidden opacity-20 lg:block">
        <img
          src={
            testimonials[(activeIndex + 1) % testimonials.length].image
          }
          alt=""
          className="h-full w-full object-cover"
          style={{ objectPosition: "left center" }}
        />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent to-[#FAF8F5]" />
      </div>
    </div>
  );
}
