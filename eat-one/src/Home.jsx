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
  Minus,
  Plus,
  Play,
  ShoppingBag,
} from "lucide-react";
import { Link, ProductCard, useStore, resolveVariant, cartItemKey } from "./App";
import { api, money } from "./api";
import { productWeightGrams } from "./shipping";
export function Home() {
  const { products, cart, setCart, toast, config } = useStore();
  const [quickWeights, setQuickWeights] = useState({});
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
  const quickProducts = products
    .filter((product) => product.category === "Nutrition laddoos" && product.stock > 0)
    .slice(0, 3);
  const quickRows = quickProducts.map((product) => {
    const variant = resolveVariant(product, quickWeights[product.id]);
    const key = cartItemKey({ id: product.id, weight: variant.weight });
    const defaultKey = cartItemKey({ id: product.id, weight: resolveVariant(product).weight });
    const quantity =
      cart.find(
        (item) =>
          cartItemKey(item) === key ||
          (!item.weight && item.id === product.id && key === defaultKey),
      )?.quantity || 0;
    return { product, variant, key, quantity };
  });
  const quickCartRows = quickProducts.flatMap((product) =>
    cart
      .filter((item) => item.id === product.id && item.quantity > 0)
      .map((item) => {
        const variant = resolveVariant(product, item.weight);
        return {
          key: cartItemKey({ id: product.id, weight: variant.weight }),
          product,
          variant,
          quantity: item.quantity,
        };
      }),
  );
  const quickTotal = quickCartRows.reduce(
    (sum, row) => sum + row.variant.price * row.quantity,
    0,
  );
  const quickWeight = quickCartRows.reduce(
    (sum, row) => sum + (productWeightGrams(row.variant.weight) || 0) * row.quantity,
    0,
  );
  function changeQuickProduct(product, variant, change) {
    const targetKey = cartItemKey({ id: product.id, weight: variant.weight });
    const defaultKey = cartItemKey({ id: product.id, weight: resolveVariant(product).weight });
    setCart((current) => {
      const existing = current.find(
        (item) =>
          cartItemKey(item) === targetKey ||
          (!item.weight && item.id === product.id && targetKey === defaultKey),
      );
      const otherQty = current
        .filter((item) => item.id === product.id && item !== existing)
        .reduce((sum, item) => sum + item.quantity, 0);
      const nextQuantity = Math.max(
        0,
        Math.min(product.stock - otherQty, (existing?.quantity || 0) + change),
      );
      if (nextQuantity === (existing?.quantity || 0)) {
        if (change > 0) toast("That’s all the stock available right now.");
        return current;
      }
      if (!nextQuantity) return current.filter((item) => item !== existing);
      if (existing)
        return current.map((item) =>
          item === existing
            ? { ...item, weight: variant.weight, quantity: nextQuantity }
            : item,
        );
      return [...current, { id: product.id, weight: variant.weight, quantity: nextQuantity }];
    });
  }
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
          <div className="quick-order" aria-label="Easy order">
          <div className="quick-order-head">
            <div>
              <strong>Pack my box</strong>
              <span>Mix & match favourites</span>
            </div>
            <span><Leaf size={13} /> Fresh batch</span>
          </div>
          {quickRows.length ? (
            <>
              <div className="quick-order-products">
                {quickRows.map(({ product, variant, quantity }) => (
                  <article className={quantity ? "selected" : ""} key={product.id}>
                    <img src={product.image} alt="" />
                    <div className="quick-product-copy">
                      <strong>{product.name}</strong>
                      <span>{variant.weight} · {money(variant.price)}</span>
                      {product.variants?.length > 1 && (
                        <div className="quick-pack-pills" role="group" aria-label={`Pack size for ${product.name}`}>
                          {product.variants.map((v) => (
                            <button
                              key={v.weight}
                              type="button"
                              className={variant.weight === v.weight ? "selected" : ""}
                              onClick={() =>
                                setQuickWeights((prev) => ({ ...prev, [product.id]: v.weight }))
                              }
                            >
                              {v.weight}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="quick-stepper" aria-label={`${product.name} ${variant.weight} quantity`}>
                      <button type="button" onClick={() => changeQuickProduct(product, variant, -1)} disabled={!quantity} aria-label={`Remove one ${product.name} ${variant.weight}`}><Minus size={15} /></button>
                      <output aria-live="polite">{quantity}</output>
                      <button type="button" onClick={() => changeQuickProduct(product, variant, 1)} disabled={quantity >= product.stock} aria-label={`Add one ${product.name} ${variant.weight}`}><Plus size={15} /></button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="quick-order-summary">
                <div><span>Your box</span><small>Live preview</small></div>
                {quickCartRows.map((row) => (
                  <div key={row.key}>
                    <span>{row.product.name} ({row.variant.weight}) × {row.quantity}</span>
                    <span>{money(row.variant.price * row.quantity)}</span>
                  </div>
                ))}
                {!quickTotal && <p>Add at least one pack to begin.</p>}
                <div><span>Total weight</span><span>{quickWeight ? (quickWeight >= 1000 ? `${quickWeight / 1000} kg` : `${quickWeight} g`) : "0 g"}</span></div>
                <div className="quick-total"><strong>Grand total</strong><strong>{money(quickTotal)}</strong></div>
              </div>
              {quickTotal ? (
                <Link className="button quick-order-cta" to="/checkout">
                  <ShoppingBag size={16} /> Continue to checkout
                </Link>
              ) : (
                <button className="button quick-order-cta" type="button" disabled>
                  <ShoppingBag size={16} /> Select a pack to continue
                </button>
              )}
              <small className="quick-order-note">Secure checkout · Shipping calculated from your delivery address</small>
            </>
          ) : (
            <div className="quick-order-empty">
              <p>Fresh laddoo packs are being added to the pantry.</p>
              <Link className="text-link" to="/shop">Browse all snacks <ArrowUpRight size={15} /></Link>
            </div>
          )}
          </div>
          <p>
            Thoughtfully made with nuts, seeds, dates and familiar ingredients.
            <br className="desktop" /> Build a box from the live EatOne pantry and
            order in a few easy steps.
          </p>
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
          {[
            {
              name: "Nutrition laddoos",
              sub: "Little rounds of happiness",
              image: "/images/products/multi-nutrition-ladoo.png",
              cls: "peach",
            },
            {
              name: "Granola",
              sub: "Make mornings your favourite",
              image: "/images/products/granola.png",
              cls: "green",
            },
            {
              name: "Snack boxes",
              sub: "A little joy, all wrapped up",
              image: "/images/products/wedding-glow-ladoo.png",
              cls: "yellow",
            },
          ].map((c, i) => (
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
      <section className="section arrivals">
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
        {products.length ? (
          <div className="product-grid">
            {products.map((p) => (
              <ProductCard p={p} key={p.id} />
            ))}
          </div>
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
            className="text-link"
            href="https://www.instagram.com/eat.one1/"
            target="_blank"
            rel="noreferrer"
          >
            See more customer stories <Instagram size={17} />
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
