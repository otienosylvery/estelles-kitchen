
import { useState } from "react";
import galleryItems from "../data/gallery";

export default function Gallery() {
  const [activeCategory, setActiveCategory] = useState("All");

  const categories = ["All", "Food", "Private Dining", "Events"];

  const filteredItems =
    activeCategory === "All"
      ? galleryItems
      : galleryItems.filter(
          (item) => item.category === activeCategory,
        );

  return (
    <section className="gallery-section" id="gallery">
      <div className="gallery-container">
        <div className="gallery-heading">
          <span className="eyebrow">A Visual Experience</span>

          <h2>Food, Moments &amp; Memories</h2>

          <p>
            A glimpse into the art of thoughtful food presentation, beautiful
            dining experiences and memorable occasions.
          </p>
        </div>

        <div className="gallery-filters">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={
                activeCategory === category ? "active" : ""
              }
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="gallery-grid">
          {filteredItems.map((item) => (
            <article className="gallery-item" key={item.id}>
              <img
                src={item.image}
                alt={item.title}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                  event.currentTarget.parentElement.classList.add(
                    "image-unavailable",
                  );
                }}
              />

              <div className="gallery-overlay">
                <span>{item.category}</span>
                <h3>{item.title}</h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
