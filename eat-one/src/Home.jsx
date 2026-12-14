import React, { useState } from "react";
import {
  ArrowUpRight,
  Leaf,
  Heart,
  Sparkles,
  Package,
  Instagram,
  Check,
  MapPin,
  Play,
} from "lucide-react";
import { Link, ProductCard, useStore, getCategories } from "./App";
import { api } from "./api";
export function Home() {
  const { products, config } = useStore();
  const [activeCategory, setActiveCategory] = useState("All snacks");
  const storeSettings = config?.settings || {};
  const instagramReels =
    Array.isArray(storeSettings.instagramReels) && storeSettings.instagramReels.length
      ? storeSettings.instagramReels
      : [
          { thumbnail: "/images/instagram-1.jpg", url: "https://www.instagram.com/eat.one1/reels/", caption: "Fresh batch in the EatOne kitchen" },
          { thumbnail: "/images/instagram-2.jpg", url: "https://www.instagram.com/eat.one1/reels/", caption: "Hand-rolled nutrition laddoos" },
          { thumbnail: "/images/instagram-3.jpg", url: "https://www.instagram.com/eat.one1/reels/", caption: "Small-batch packing" },
          { thumbnail: "/images/instagram-4.jpg", url: "https://www.instagram.com/eat.one1/reels/", caption: "Seeds, nuts & dates" },
        ];
  const customerReviews = Array.isArray(storeSettings.customerReviews)
    ? storeSettings.customerReviews.filter((r) => r?.quote && r?.author)
    : [];
  const homeCategories = getCategories(config);
  const crunchCards = Array.isArray(storeSettings.crunchCards)
    ? storeSettings.crunchCards.filter((c) => c?.name)
    : [];
  const filteredProducts =
    activeCategory === "All snacks"
      ? products
      : products.filter((p) => p.category === activeCategory);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> BIG ON TASTE. MINDFUL BY NATURE.
          </div>
          <h1>
            One Laddoo.
            <span className="hero-subline">
              A daily dose of <em>goodness.</em>
            </span>
          </h1>
          <p>
            Thoughtfully made with nuts, seeds, dates and familiar ingredients.
            <br className="desktop" /> Handcrafted in small batches for your
            daily nutrition.
          </p>
          <a
            className="button hero-cta"
            href="#a-few-good-things"
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById("a-few-good-things")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            Explore snacks <ArrowUpRight size={17} />
          </a>
          <div className="hero-trust-row" aria-label="EatOne product qualities">
            <span><Leaf size={14} /> Ingredient details</span>
            <span><Package size={14} /> Live availability</span>
            <span><Heart size={14} /> Handcrafted batches</span>
          </div>
        </div>
        <div className="hero-art">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <Link
            to="/product/granola-for-healthy-breakfast"
            className="hero-food"
            aria-label="View Weight-Management Granola"
          >
            <img
              src="/images/products/granola.png"
              alt="Granola with oats, nuts, seeds and raisins, ready for a happy snack break"
            />
          </Link>
          <span className="hero-sticker">
            small bites.
            <br />
            <b>BIG JOY.</b>
            <Heart size={20} />
          </span>
          <span className="ingredient-tag tag-one">
            <span className="dot" /> A little nutty
          </span>
          <span className="ingredient-tag tag-two">
            <Leaf size={15} /> A little wholesome
          </span>
          <span className="ingredient-tag tag-three">
            100% snack-worthy <Sparkles size={15} />
          </span>
          <div className="hand-note">
            your everyday
            <br />
            little pick-me-up{" "}
            <svg width="55" height="45" viewBox="0 0 55 45" aria-hidden="true">
              <path d="M4 5q40-8 39 30m-9-9 10 11 6-14" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </div>
        </div>
        <div className="hero-bottom">
          MADE WITH LOVE IN BANGALORE{" "}
          <span>01 / A BETTER KIND OF SNACK BREAK</span>
        </div>
      </section>
      <div className="ticker" aria-label="EatOne values">
        <div>
          {Array.from({ length: 4 }, (_, i) => (
            <React.Fragment key={i}>
              <span>LITTLE BITES, BIG JOY</span>
              <span>✳</span>
              <span>THOUGHTFULLY MADE</span>
              <span>✳</span>
              <span>SNACK HAPPY, EVERY DAY</span>
              <span>✳</span>
            </React.Fragment>
          ))}
        </div>
      </div>
      <section className="intro section">
        <span className="eyebrow">HELLO, WE’RE EATONE</span>
        <h2>
          Good snacking is a feeling.
          <br />
          <em>Let’s make it an everyday thing.</em>
        </h2>
        <p>
          Simple pleasures. Ingredients you can get to know.
          <br />
          Snacks that make a little room for joy in your day.
        </p>
        <Link to="/our-story" className="text-link">
          A little more about us <ArrowUpRight size={17} />
        </Link>
      </section>
      {crunchCards.length > 0 && (
        <section className="section collections">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THERE’S A SNACK FOR THAT</span>
              <h2>
                Find your kind of <em>crunch.</em>
              </h2>
            </div>
            <Link to="/shop" className="text-link">
              Explore all snacks <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="category-grid">
            {crunchCards.map((c, i) => (
              <Link
                to={"/shop?category=" + encodeURIComponent(c.name)}
                className={"category-card " + c.cls}
                key={c.name}
              >
                <span className="category-num">0{i + 1} / THE SNACK EDIT</span>
                <div className="category-image">
                  <img
                    loading="lazy"
                    src={c.image}
                    alt={c.name + " from EatOne’s kitchen"}
                  />
                </div>
                <div className="category-label">
                  <div>
                    <h3>{c.name}</h3>
                    <p>{c.sub}</p>
                  </div>
                  <span className="round-arrow">
                    <ArrowUpRight size={22} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="section arrivals" id="a-few-good-things">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR NEXT SNACK OBSESSION</span>
            <h2>
              A few good <em>things.</em>
            </h2>
          </div>
          <Link to="/shop" className="text-link">
            Shop all <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="filter-chips home-filter-chips" role="tablist" aria-label="Filter snacks by category">
          {homeCategories.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={activeCategory === c}
              className={activeCategory === c ? "selected" : ""}
              onClick={() => setActiveCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {products.length ? (
          filteredProducts.length ? (
            <div className="product-grid">
              {filteredProducts.map((p) => (
                <ProductCard p={p} key={p.id} />
              ))}
            </div>
          ) : (
            <div className="coming-soon">
              <div className="coming-illustration">
                <Package size={54} strokeWidth={1} />
              </div>
              <div>
                <span className="eyebrow">EMPTY SHELF IN THIS CATEGORY</span>
                <h3>Nothing in {activeCategory} right now.</h3>
                <p>Explore our other freshly made snacks in the EatOne pantry.</p>
                <button
                  type="button"
                  className="button"
                  onClick={() => setActiveCategory("All snacks")}
                >
                  Show all snacks <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="coming-soon">
            <div className="coming-illustration">
              <Package size={66} strokeWidth={1} />
              <Sparkles size={24} />
            </div>
            <div>
              <span className="eyebrow">SOMETHING DELICIOUS IS ON ITS WAY</span>
              <h3>Good things take a little mixing.</h3>
              <p>
                Our snack shelf is getting ready. Follow along for the first
                fresh drop.
              </p>
              <a
                className="text-link"
                href="https://www.instagram.com/eat.one1/"
                target="_blank"
                rel="noreferrer"
              >
                Be part of our snack circle <Instagram size={17} />
              </a>
            </div>
            <span className="coming-seal">
              worth
              <br />
              the wait!
            </span>
          </div>
        )}
      </section>
      <section className="reviews section" aria-labelledby="reviews-heading">
        <div className="reviews-copy">
          <span className="eyebrow">FROM THE EATONE COMMUNITY</span>
          <h2 id="reviews-heading">
            Snack love,
            <br />
            <em>straight from you.</em>
          </h2>
          <div className="review-stars" aria-label="Five-star customer review">
            ★★★★★
          </div>
          <blockquote>
            “I recently ordered Multi Nutrition Ladoo from @eat.one1 and it was
            amazing! The taste, quality and freshness are just outstanding.”
          </blockquote>
          <p className="review-attribution">
            Review shared in EatOne’s Instagram highlights · Customer name
            not shown
          </p>
          <a
            className="button stories-cta"
            href="https://www.instagram.com/eat.one1/"
            target="_blank"
            rel="noreferrer"
          >
            See more customer stories <Instagram size={20} />
          </a>
          <p className="review-note">
            This is an individual customer experience. Product ingredients,
            allergens and nutrition information appear on each product page.
          </p>
        </div>
        <figure className="review-highlight">
          <img
            src="/images/review-multi-nutrition-laddoo.png"
            alt="Customer review of EatOne Multi Nutrition Laddoo, showing a container of laddoos and a five-star recommendation"
          />
          <figcaption>Shared from EatOne’s Instagram highlights.</figcaption>
        </figure>
      </section>
      <section className="section feed-section" aria-labelledby="feed-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">WATCH</span>
            <h2 id="feed-heading">From our kitchen, to your feed.</h2>
          </div>
          <a
            className="text-link"
            href={storeSettings.instagram || "https://www.instagram.com/eat.one1/"}
            target="_blank"
            rel="noreferrer"
          >
            @eat.one1 <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="reel-grid">
          {instagramReels.map((reel, idx) => (
            <a
              key={idx}
              className="reel-card"
              href={reel.url || "https://www.instagram.com/eat.one1/reels/"}
              target="_blank"
              rel="noreferrer"
            >
              <img
                loading="lazy"
                src={reel.thumbnail || `/images/instagram-${(idx % 12) + 1}.jpg`}
                alt={reel.caption || "EatOne Instagram Reel"}
              />
              <span className="reel-badge">REEL{reel.views ? ` · ${reel.views}` : ""}</span>
              <span className="reel-play">
                <span className="reel-play-btn"><Play size={22} fill="currentColor" /></span>
                <small>Watch on Instagram</small>
              </span>
              <span className="reel-handle">@eat.one1</span>
            </a>
          ))}
        </div>
      </section>
      {customerReviews.length > 0 && (
        <section className="section mini-reviews-section" aria-labelledby="habits-heading">
          <div className="mini-reviews-head">
            <span className="eyebrow">LOVED DAILY</span>
            <h2 id="habits-heading">Real people. Real habits.</h2>
          </div>
          <div className="mini-reviews-grid">
            {customerReviews.map((item, idx) => (
              <article className="mini-review-card" key={idx}>
                <div className="mini-review-stars" aria-label="Five stars">★★★★★</div>
                <p>{item.quote}</p>
                <div className="mini-review-author">
                  <span className="mini-avatar" aria-hidden="true">
                    {(item.author || "C").trim().charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{item.author}</strong>
                    {item.role && <small>{item.role}</small>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="ritual">
        <div className="ritual-image">
          <img
            loading="lazy"
            src="/images/products/granola.png"
            alt="A fresh bowl of EatOne granola with oats, nuts, seeds and raisins"
          />
          <span>FROM OUR KITCHEN, WITH LOVE.</span>
        </div>
        <div className="ritual-copy">
          <span className="eyebrow">MORE THAN A SNACK BREAK</span>
          <h2>
            Small rituals.
            <br />
            <em>Feel-good moments.</em>
          </h2>
          <p>
            A handful with your morning coffee. A laddoo after a long day. A
            little something shared with someone you love.
          </p>
          <p>
            We’re here for the everyday moments that deserve a little extra
            goodness.
          </p>
          <Link className="button" to="/our-story">
            Get to know EatOne <ArrowUpRight size={18} />
          </Link>
        </div>
      </section>
      <section className="values section">
        {[
          [
            Leaf,
            "Know your ingredients",
            "Find ingredients and allergens on every product.",
          ],
          [
            Heart,
            "Made for your everyday",
            "From slow breakfasts to those on-the-go moments.",
          ],
          [
            Package,
            "A thoughtful little delivery",
            "A bit of Bangalore, on its way to your doorstep.",
          ],
        ].map(([Icon, title, text]) => (
          <div key={title}>
            <Icon size={30} strokeWidth={1.2} />
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <Newsletter />
    </>
  );
}
export function About() {
  return (
    <section className="section about-seo-page" aria-labelledby="eatone-store-guide">
      <div className="about-seo-hero">
        <span className="eyebrow">ABOUT EATONE.STORE</span>
        <h1 id="eatone-store-guide">
          eatone.store — Everyday Nutrition, <em>Naturally Sweetened.</em>
        </h1>
        <p className="about-seo-lead">
          Handmade sugar-free laddoos, nutrient-rich seed &amp; nut blends, and crunchy breakfast granola — crafted in small batches in Bangalore with <strong>no added sugar, no jaggery, and no preservatives</strong>.
        </p>
      </div>
      <div className="about-seo-grid">
        <article className="panel">
          <h2>Handcrafted Sugar-Free Laddoos Made in Small Batches</h2>
          <p>
            Welcome to <strong>eatone.store</strong>, the official online store of EatOne. Every snack in our kitchen is hand-rolled using roasted seeds, crunchy nuts, naturally sweet dates, and pure ghee — giving families a clean, dependable alternative to refined-sugar sweets.
          </p>
          <ul>
            <li><strong>Multi-Nutrition Ladoos:</strong> Flax, pumpkin, watermelon, and sunflower seeds with almonds, cashews, dates, and pure ghee.</li>
            <li><strong>Multi-Nutrition Ladoos with Additional Dry Fruits:</strong> Enriched with walnuts, pistachios, sesame seeds, and crispy makhana (fox nuts).</li>
            <li><strong>Chocolate Hazelnut Sugar-Free Ladoos:</strong> Roasted hazelnuts and unsweetened cocoa powder paired with dates and eight wholesome seeds and nuts.</li>
            <li><strong>Gond &amp; Poppy Seed Ladoos:</strong> Traditional edible gum (gond), khus khus, raisins, fox nuts, and dry fruits crafted for everyday strength.</li>
            <li><strong>Wedding Glow Ladoos:</strong> Black sesame, aliv seeds, fenugreek, cardamom, and dry ginger in a celebratory, daily-friendly blend.</li>
          </ul>
        </article>
        <article className="panel">
          <h2>Targeted Seed Blends, Biotin Powder &amp; Breakfast Granola</h2>
          <p>
            Beyond laddoos, <strong>eatone.store</strong> crafts specialized pantry staples made with transparent, familiar kitchen ingredients:
          </p>
          <ul>
            <li><strong>Hair Care Aliv Seed Ladoos:</strong> Garden cress (aliv) seeds, fenugreek, white sesame, almonds, walnuts, gond, cardamom, and dry ginger.</li>
            <li><strong>Thyroid Wellness Ladoos:</strong> Selenium-rich Brazil nuts balanced with pumpkin, sunflower, flax, watermelon, and aliv seeds.</li>
            <li><strong>Biotin Powder:</strong> Twelve roasted nuts, seeds, dry dates, and makhana finely blended for an easy daily scoop in milk, smoothies, or bowls.</li>
            <li><strong>Weight-Management Granola:</strong> Crisp rolled oats, almonds, walnuts, four seeds, black raisins, cinnamon, and a touch of honey.</li>
          </ul>
          <h2>Easy Online Ordering Across India</h2>
          <p>
            Shopping on <strong>eatone.store</strong> is transparent from kitchen to doorstep. Every product page lists full ingredients, allergen notes, nutrition values, shelf life, and 500 g, 750 g, and 1 kg packs. Shipping is calculated by packed weight and PIN code, UPI payments are verified directly, and orders can be followed live on our tracker.
          </p>
          <Link className="button" to="/shop">
            Explore all snacks <ArrowUpRight size={17} />
          </Link>
        </article>
      </div>
    </section>
  );
}
export function Newsletter() {
  const [email, setEmail] = useState(""),
    [consent, setConsent] = useState(false),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <section className="newsletter">
      <div>
        <span className="eyebrow">LET’S STAY IN THE SNACK LOOP</span>
        <h2>
          A little goodness.
          <br />
          <em>In your inbox.</em>
        </h2>
        <p>Fresh drops, snack stories, and happy little updates.</p>
      </div>
      {done ? (
        <div className="newsletter-success">
          <Check size={32} />
          <h3>You’re in our snack circle.</h3>
          <p>We’ll be in touch when something good is ready.</p>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await api("/subscribe", {
                method: "POST",
                body: { email, consent },
              });
              setDone(true);
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="newsletter-input">
            <input
              type="email"
              required
              placeholder="Your email address"
              aria-label="Email for snack updates"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button disabled={busy} aria-label="Subscribe to updates">
              <ArrowUpRight />
            </button>
          </div>
          <label className="check-label">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            I’d like occasional EatOne emails. Unsubscribe via WhatsApp
            anytime.
          </label>
          {error && <p className="form-error">{error}</p>}
        </form>
      )}
    </section>
  );
}
export function Story() {
  return (
    <>
      <section className="page-banner">
        <span className="eyebrow">FROM BANGALORE, WITH LOVE</span>
        <h1>
          Small bites.
          <br />
          <em>A story worth sharing.</em>
        </h1>
        <p>Welcome to our happy little snack corner.</p>
      </section>
      <section className="section story-layout">
        <img
          src="/images/products/multi-nutrition-ladoo.png"
          alt="Multi Nutrition laddoos from EatOne’s kitchen"
        />
        <div>
          <span className="eyebrow">HI, WE’RE EATONE</span>
          <h2>
            A little care.
            <br />
            In every <em>bite.</em>
          </h2>
          <p>
            EatOne started with a simple idea: make everyday snacking a little
            more thoughtful, and a whole lot more enjoyable.
          </p>
          <p>
            Based in Bangalore, we share our batches, packing days, and snack
            moments with a growing community on Instagram. From granola mornings
            to little laddoo breaks, we love making room for the small things.
          </p>
          <p>
            Our Instagram describes our approach as no added sugar, jaggery, or
            preservatives. Please check each product’s ingredients and nutrition
            information for its own recipe and naturally occurring sugars.
          </p>
          <a
            href="https://www.instagram.com/eat.one1/"
            className="text-link"
            target="_blank"
            rel="noreferrer"
          >
            Come say hello to EatOne <Instagram size={17} />
          </a>
          <div className="story-location">
            <MapPin size={18} />
            Bangalore, India · Sharing snack joy across India
          </div>
        </div>
      </section>
      <Newsletter />
    </>
  );
}
export function Journal() {
  return (
    <>
      <section className="page-banner">
        <span className="eyebrow">THE SNACK JOURNAL</span>
        <h1>
          Little reads.
          <br />
          <em>Good food for thought.</em>
        </h1>
        <p>Simple ideas for a more thoughtful snack ritual.</p>
      </section>
      <section className="section journal-grid">
        {[
          [
            "A little breakfast ritual",
            "Pair your granola with plain yoghurt or milk, add fruit you enjoy, and take a moment to make breakfast your own. Check your chosen granola’s ingredients and portion information.",
            "/images/products/granola.png",
          ],
          [
            "Get to know your ingredients",
            "Before trying something new, check the full ingredients and allergen list. “No added sugar” does not mean sugar-free: ingredients such as dried fruit can contain naturally occurring sugars.",
            "/images/products/flax-pumpkin-sesame-ladoo.png",
          ],
          [
            "Keep your snacks happy",
            "Follow the storage guidance on each product and keep packs tightly closed. Use a clean, dry spoon, and check the best-before information on your pack.",
            "/images/products/wedding-glow-ladoo.png",
          ],
        ].map(([title, text, image]) => (
          <article key={title}>
            <img src={image} alt="From the EatOne kitchen" loading="lazy" />
            <span className="eyebrow">EVERYDAY GOODNESS</span>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
    </>
  );
}
