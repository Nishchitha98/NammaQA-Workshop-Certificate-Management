export function TestimonialCard({ author, text, href }) {
  const Tag = href ? "a" : "div";
  const initials = (author?.name || "N")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Tag
      {...(href ? { href, target: "_blank", rel: "noopener noreferrer" } : {})}
      className="greview-card"
    >
      <p className="greview-text">&ldquo;{text}&rdquo;</p>
      <div className="greview-head">
        <div className="greview-avatar" aria-hidden="true">
          {initials}
        </div>
        <div>
          <h3 className="greview-name">{author?.name}</h3>
          <p className="greview-handle">{author?.handle}</p>
        </div>
      </div>
    </Tag>
  );
}

export function TestimonialsSection({
  title,
  description,
  testimonials,
  bottomTestimonials,
}) {
  const rowTwo =
    bottomTestimonials?.length > 0
      ? bottomTestimonials
      : [...testimonials].reverse();

  return (
    <section className="greview-section" aria-label="Google reviews of NammaQA">
      <div className="wrap greview-top">
        <h2>{title}</h2>
        <p className="lead">{description}</p>
      </div>

      <div className="greview-marquee-wrap">
        <div className="greview-marquee-rows">
          <div className="greview-marquee-track">
            {[0, 1].map((setIdx) => (
              <div
                key={setIdx}
                className="greview-marquee-set"
                aria-hidden={setIdx === 1}
                inert={setIdx === 1}
              >
                {testimonials.map((testimonial, index) => (
                  <TestimonialCard
                    key={`r1-${setIdx}-${index}`}
                    {...testimonial}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="greview-marquee-track reverse">
            {[0, 1].map((setIdx) => (
              <div
                key={setIdx}
                className="greview-marquee-set"
                aria-hidden={setIdx === 1}
                inert={setIdx === 1}
              >
                {rowTwo.map((testimonial, index) => (
                  <TestimonialCard
                    key={`r2-${setIdx}-${index}`}
                    {...testimonial}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="greview-fade-left" aria-hidden="true" />
        <div className="greview-fade-right" aria-hidden="true" />
      </div>
    </section>
  );
}
