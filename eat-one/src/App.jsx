import React, { useState, useEffect, useRef, createContext, useContext } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  Menu,
  X,
  Plus,
  Minus,
  Leaf,
  Package,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Instagram,
  MapPin,
  Sparkles,
  LogOut,
} from "lucide-react";
import { api, money } from "./api";
import { Admin } from "./Admin";
import { Account, Checkout, Login, TrackOrder } from "./Customer";
import { Home, About, Story, Journal, Newsletter } from "./Home";
import BrownieCompanion from "./BrownieCompanion";
import { ErrorPage, recordLastValidRoute } from "./ErrorPage";
export const Context = createContext();
export const useStore = () => useContext(Context);
export const categories = [
  "All snacks",
  "Nutrition laddoos",
  "Granola",
  "Nuts & seeds",
  "Snack boxes",
];
export const genres = [
  "All occasions",
  "Everyday snacking",
  "Breakfast ritual",
  "On the go",
  "Gifting",
];
export function getCategories(config) {
  const custom = config?.settings?.productCategories;
  const list = Array.isArray(custom) && custom.length ? custom : categories.slice(1);
  return ["All snacks", ...new Set(list.filter((c) => c && c !== "All snacks"))];
}
export function getGenres(config) {
  const custom = config?.settings?.productOccasions;
  const list = Array.isArray(custom) && custom.length ? custom : genres.slice(1);
  return ["All occasions", ...new Set(list.filter((g) => g && g !== "All occasions"))];
}
export function resolveVariant(p, weight) {
  if (!p) return { weight: "", price: 0, mrp: 0, pieces: "" };
  const list = Array.isArray(p.variants) && p.variants.length ? p.variants : [];
  if (!list.length) return { weight: p.weight, price: p.price, mrp: p.mrp, pieces: p.pieces || "" };
  const norm = (w) => String(w || "").trim().toLowerCase().replace(/\s+/g, "");
  if (weight) {
    const found = list.find((v) => norm(v.weight) === norm(weight));
    if (found) return found;
  }
  return list[0];
}
export function cartItemKey(item) {
  return `${item.id}::${String(item.weight || "").trim().toLowerCase().replace(/\s+/g, "")}`;
}
const GUEST_CART_KEY = "eatone-cart-guest";
export const MAX_PACKS_PER_PRODUCT = 3;
export function bulkWhatsappUrl(config, productName = "") {
  const digits = config?.settings?.whatsapp || "918618401072";
  const msg = productName
    ? `Hi EatOne! I'd like to place a bulk order (more than ${MAX_PACKS_PER_PRODUCT} packs) for ${productName}.`
    : `Hi EatOne! I'd like to place a bulk order (more than ${MAX_PACKS_PER_PRODUCT} packs).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}
function sanitizeCartList(raw) {
  if (!Array.isArray(raw)) return [];
  const perProduct = new Map();
  const result = [];
  for (const i of raw) {
    if (!i || typeof i.id !== "string" || !Number.isInteger(i.quantity) || i.quantity <= 0) continue;
    const used = perProduct.get(i.id) || 0;
    const allowed = Math.min(MAX_PACKS_PER_PRODUCT - used, i.quantity);
    if (allowed <= 0) continue;
    perProduct.set(i.id, used + allowed);
    result.push({
      id: i.id,
      quantity: allowed,
      ...(typeof i.weight === "string" && i.weight ? { weight: i.weight } : {}),
    });
  }
  return result;
}
function readGuestCart() {
  try {
    localStorage.removeItem("eatone-cart");
    return sanitizeCartList(
      JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]"),
    );
  } catch {
    return [];
  }
}
function mergeCartLists(primary, secondary) {
  const map = new Map();
  const perProduct = new Map();
  for (const item of [...primary, ...secondary]) {
    const used = perProduct.get(item.id) || 0;
    const allowed = Math.min(MAX_PACKS_PER_PRODUCT - used, item.quantity);
    if (allowed <= 0) continue;
    perProduct.set(item.id, used + allowed);
    const k = cartItemKey(item);
    const prev = map.get(k);
    map.set(k, {
      id: item.id,
      ...(item.weight ? { weight: item.weight } : {}),
      quantity: (prev ? prev.quantity : 0) + allowed,
    });
  }
  return [...map.values()];
}
export function Link({ to, children, ...props }) {
  return (
    <a
      href={to}
      {...props}
      onClick={(e) => {
        if (
          e.button === 0 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey &&
          !e.altKey &&
          !props.target
        ) {
          e.preventDefault();
          history.pushState({}, "", to);
          dispatchEvent(new PopStateEvent("popstate"));
          window.scrollTo({ top: 0, behavior: "instant" });
        }
        props.onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}
export function Empty({
  icon: Icon = ShoppingBag,
  title,
  description,
  action = "Explore snacks",
  to = "/shop",
  onAction,
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={36} strokeWidth={1.3} />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action &&
        (onAction ? (
          <button className="button" onClick={onAction}>
            {action}
            <ArrowUpRight size={17} />
          </button>
        ) : (
          <Link className="button" to={to}>
            {action}
            <ArrowUpRight size={17} />
          </Link>
        ))}
    </div>
  );
}
export default function App() {
  const [route, setRoute] = useState(location.pathname + location.search),
    [user, setUser] = useState(null),
    [products, setProducts] = useState([]),
    [config, setConfig] = useState(null),
    [wishlist, setWishlist] = useState([]),
    [cart, setCart] = useState(() => readGuestCart()),
    [cartOpen, setCartOpen] = useState(false),
    [mobile, setMobile] = useState(false),
    [scrolled, setScrolled] = useState(false),
    [notice, setNotice] = useState(""),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState("");
  const toast = (message) => setNotice(message);
  async function reload() {
    const [p, c] = await Promise.all([api("/products"), api("/config")]);
    setProducts(p.products);
    setConfig(c);
  }
  useEffect(() => {
    const handler = () => {
      setRoute(location.pathname + location.search);
      setMobile(false);
      setCartOpen(false);
    };
    addEventListener("popstate", handler);
    const onScroll = () => setScrolled(window.scrollY > 36);
    addEventListener("scroll", onScroll, { passive: true });
    Promise.all([
      reload(),
      api("/auth/me")
        .then((d) => setUser(d.user))
        .catch(() => setUser(null)),
    ])
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
    return () => {
      removeEventListener("popstate", handler);
      removeEventListener("scroll", onScroll);
    };
  }, []);
  const syncedUserRef = useRef(null);
  const prevUserIdRef = useRef(null);
  useEffect(() => {
    let cancelled = false;
    const prevUserId = prevUserIdRef.current;
    prevUserIdRef.current = user?.id || null;
    if (user) {
      syncedUserRef.current = null;
      api("/wishlist")
        .then((d) => {
          if (!cancelled) setWishlist(d.ids);
        })
        .catch((e) => toast(e.message));
      api("/cart")
        .then((d) => {
          if (cancelled) return;
          const serverItems = sanitizeCartList(d.items);
          const guestItems = readGuestCart();
          localStorage.removeItem(GUEST_CART_KEY);
          const next = guestItems.length
            ? mergeCartLists(serverItems, guestItems)
            : serverItems;
          syncedUserRef.current = user.id;
          setCart(next);
          if (guestItems.length) {
            api("/cart", { method: "PUT", body: { items: next } }).catch(
              () => {},
            );
          }
        })
        .catch((e) => {
          if (!cancelled) toast(e.message);
        });
    } else {
      syncedUserRef.current = null;
      setWishlist([]);
      if (prevUserId) {
        localStorage.removeItem(GUEST_CART_KEY);
        setCart([]);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [user]);
  useEffect(() => {
    if (user) {
      if (syncedUserRef.current === user.id) {
        api("/cart", { method: "PUT", body: { items: cart } }).catch(() => {});
      }
    } else if (!loading) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    }
  }, [cart, user, loading]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    const p = route.split("?")[0];
    const origin = window.location.origin;
    const slug = p.startsWith("/product/") ? decodeURIComponent(p.slice(9)) : "";
    const prod = slug ? products.find((item) => item.slug === slug) : null;
    const isPrivate = p.startsWith("/admin") || p.startsWith("/account") || p === "/checkout" || p === "/login" || p === "/wishlist";
    const meta = p.startsWith("/admin")
      ? { title: "Admin · EatOne", desc: "EatOne store administration." }
      : prod
        ? {
            title: `${prod.name} | eatone.store — EatOne`,
            desc: prod.description || "Handmade sugar-free snacks from eatone.store.",
            image: prod.image?.startsWith("http") ? prod.image : `${origin}${prod.image || "/images/eatone-logo.png"}`,
          }
        : p === "/shop"
          ? {
              title: "Shop Sugar-Free Laddoos, Granola & Seed Blends | eatone.store",
              desc: "Browse handmade sugar-free laddoos, dry-fruit blends, biotin powder, and weight-management granola on eatone.store.",
            }
          : p === "/our-story"
            ? {
                title: "Our Story — Small-Batch Kitchen in Bangalore | eatone.store",
                desc: "Discover how EatOne (eatone.store) crafts sugar-free laddoos and healthy snacks with nuts, seeds, dates, and pure ghee.",
              }
            : p === "/journal"
              ? {
                  title: "The Snack Journal | eatone.store — EatOne",
                  desc: "Ingredient notes, mindful snacking rituals, and recipes from the eatone.store kitchen.",
                }
              : p === "/faq"
                ? {
                    title: "Frequently Asked Questions | eatone.store — EatOne",
                    desc: "Answers on eatone.store delivery across India, UPI payments, storage, ingredients, and allergens.",
                  }
                : p === "/contact"
                  ? {
                      title: "Contact EatOne | eatone.store",
                      desc: "Reach the EatOne team on WhatsApp, email, or Instagram for orders, bulk packs, and ingredient questions.",
                    }
                  : p === "/about"
                    ? {
                        title: "About eatone.store — Sugar-Free Laddoos & Healthy Snacks",
                        desc: "Learn about eatone.store — handmade sugar-free laddoos, dry-fruit blends, biotin powder, and weight-management granola crafted in Bangalore.",
                      }
                    : p === "/track-order"
                    ? {
                        title: "Track Your Order | eatone.store — EatOne",
                        desc: "Check live order status and courier tracking for your eatone.store snack delivery.",
                      }
                    : {
                        title: "eatone.store — EatOne Sugar-Free Ladoos, Granola & Healthy Snacks",
                        desc: "Shop eatone.store for handmade sugar-free laddoos, dry-fruit blends, biotin powder, and weight-management granola. No added sugar, no jaggery, no preservatives.",
                      };
    document.title = meta.title;
    const setMeta = (selector, attr, val) => {
      const el = document.querySelector(selector);
      if (el && val) el.setAttribute(attr, val);
    };
    const isKnown =
      p === "/" ||
      p === "/shop" ||
      (p.startsWith("/product/") && Boolean(products.find((prod) => prod.slug === slug))) ||
      p === "/wishlist" ||
      p === "/login" ||
      p === "/checkout" ||
      p === "/track-order" ||
      p.startsWith("/account") ||
      p.startsWith("/admin") ||
      p === "/our-story" ||
      p === "/about" ||
      p === "/journal" ||
      p === "/faq" ||
      p === "/contact" ||
      p.startsWith("/policies/");
    setMeta('meta[name="description"]', "content", meta.desc);
    setMeta('meta[name="robots"]', "content", isPrivate || !isKnown ? "noindex, nofollow" : "index, follow");
    setMeta('link[rel="canonical"]', "href", `${origin}${p === "/" ? "/" : p}`);
    setMeta('meta[property="og:title"]', "content", meta.title);
    setMeta('meta[property="og:description"]', "content", meta.desc);
    setMeta('meta[property="og:url"]', "content", `${origin}${p === "/" ? "/" : p}`);
    setMeta('meta[property="og:image"]', "content", meta.image || `${origin}/images/eatone-logo.png`);
    setMeta('meta[name="twitter:title"]', "content", meta.title);
    setMeta('meta[name="twitter:description"]', "content", meta.desc);
    if (isKnown) recordLastValidRoute(route);
  }, [route, products]);
  function add(p, selectedWeight) {
    const v = resolveVariant(p, selectedWeight);
    const targetKey = cartItemKey({ id: p.id, weight: v.weight });
    const totalForProduct = cart
      .filter((x) => x.id === p.id)
      .reduce((sum, x) => sum + x.quantity, 0);
    if (totalForProduct >= MAX_PACKS_PER_PRODUCT) {
      toast(`Max ${MAX_PACKS_PER_PRODUCT} packs per item. Message us on WhatsApp for bulk orders!`);
      return;
    }
    if (totalForProduct >= p.stock) {
      toast("That’s all the stock available right now.");
      return;
    }
    setCart((c) => {
      const currentTotal = c
        .filter((x) => x.id === p.id)
        .reduce((sum, x) => sum + x.quantity, 0);
      if (currentTotal >= MAX_PACKS_PER_PRODUCT || currentTotal >= p.stock) return c;
      const old = c.find(
        (x) =>
          cartItemKey(x) === targetKey ||
          (!x.weight && x.id === p.id && targetKey === cartItemKey({ id: p.id, weight: resolveVariant(p).weight })),
      );
      return old
        ? c.map((x) =>
            x === old ? { ...x, weight: v.weight, quantity: x.quantity + 1 } : x,
          )
        : [...c, { id: p.id, weight: v.weight, quantity: 1 }];
    });
    toast("A little joy added to your bag.");
  }
  async function wish(id) {
    if (!user) {
      history.pushState({}, "", "/login?next=/wishlist");
      dispatchEvent(new PopStateEvent("popstate"));
      return;
    }
    try {
      const exists = wishlist.includes(id);
      await api("/wishlist/" + id, { method: exists ? "DELETE" : "PUT" });
      setWishlist((w) => (exists ? w.filter((x) => x !== id) : [...w, id]));
    } catch (e) {
      toast(e.message);
    }
  }
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {}
    setUser(null);
    history.pushState({}, "", "/");
    dispatchEvent(new PopStateEvent("popstate"));
    toast("You have signed out.");
  }
  const value = {
    user,
    setUser,
    products,
    config,
    wishlist,
    cart,
    setCart,
    toast,
    reload,
    add,
    wish,
    logout,
    setCartOpen,
    route,
  };
  const pathname = route.split("?")[0];
  return (
    <Context.Provider value={value}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="announcement">
        {config?.settings?.announcement ||
          "Little bites. Thoughtful ingredients. Made with love in Bangalore."}
        <span>
          Find your happy snack <Sparkles size={12} />
        </span>
      </div>
      <header className={scrolled ? "scrolled" : ""}>
        <Link to="/" className="logo" aria-label="EatOne home">
          <img src="/images/eatone-logo.png" alt="EatOne — Healthy Delight Everyday" />
        </Link>
        <nav aria-label="Main navigation">
          <Link className={pathname === "/shop" ? "active" : ""} to="/shop">
            Shop all
          </Link>
          <div className="nav-dropdown">
            <Link to="/shop">
              Shop by category <ChevronDown size={13} />
            </Link>
            <div className="dropdown">
              {getCategories(config).slice(1).map((c) => (
                <Link key={c} to={"/shop?category=" + encodeURIComponent(c)}>
                  {c}
                  <ArrowUpRight size={15} />
                </Link>
              ))}
            </div>
          </div>
          <Link to="/our-story">Our story</Link>
          <Link to="/journal">The snack journal</Link>
          <Link to="/faq">FAQ</Link>
          <Link
            className={pathname === "/track-order" ? "active" : ""}
            to="/track-order"
          >
            Track order
          </Link>
        </nav>
        <div className="header-actions">
          <Link to="/shop?search=1" aria-label="Search snacks">
            <Search />
          </Link>
          <Link to="/wishlist" aria-label="Wishlist">
            <Heart />
            <small>{wishlist.length || ""}</small>
          </Link>
          <Link to={user ? "/account" : "/login"} aria-label="Your account">
            <UserRound />
          </Link>
          {user && (
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </button>
          )}
          <button
            onClick={() => setCartOpen(true)}
            aria-label="Open shopping bag"
          >
            <ShoppingBag />
            <small className="bag-count">
              {cart.reduce((a, b) => a + b.quantity, 0)}
            </small>
          </button>
          <button
            className="mobile-toggle"
            aria-label="Open menu"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
        {mobile && (
          <nav className="mobile-nav">
            {[
              ["Shop all", "/shop"],
              ["Our story", "/our-story"],
              ["The snack journal", "/journal"],
              ["FAQ", "/faq"],
              ["Track order", "/track-order"],
              ["Your account", user ? "/account" : "/login"],
              ["Wishlist", "/wishlist"],
            ].map(([l, to]) => (
              <Link key={to} to={to}>
                {l}
                <ArrowUpRight size={18} />
              </Link>
            ))}
            {user && (
              <button
                type="button"
                className="mobile-logout"
                onClick={logout}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  background: "none",
                  border: 0,
                  padding: "12px 0",
                  font: "inherit",
                  color: "inherit",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                Sign out
                <LogOut size={18} />
              </button>
            )}
          </nav>
        )}
      </header>
      {mobile && (
        <div
          className="mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMobile(false)}
        />
      )}
      <main id="main">
        {loading ? (
          <div className="page-loading">
            <Leaf className="float" />
            <p>Something good is coming…</p>
          </div>
        ) : loadError ? (
          <ErrorPage
            code="Oops"
            eyebrow="CONNECTION HICCUP"
            title="We couldn’t load the store"
            description={loadError}
            autoRedirect={pathname !== "/"}
            onRetry={() => location.reload()}
          />
        ) : pathname === "/" ? (
          <Home />
        ) : pathname === "/shop" ? (
          <Shop />
        ) : pathname.startsWith("/product/") ? (
          <Product slug={decodeURIComponent(pathname.slice(9))} />
        ) : pathname === "/wishlist" ? (
          <Wishlist />
        ) : pathname === "/login" ? (
          <Login />
        ) : pathname === "/checkout" ? (
          <Checkout />
        ) : pathname === "/track-order" ? (
          <TrackOrder />
        ) : pathname.startsWith("/account") ? (
          <Account />
        ) : pathname.startsWith("/admin") ? (
          <Admin />
        ) : pathname === "/our-story" ? (
          <Story />
        ) : pathname === "/about" ? (
          <About />
        ) : pathname === "/journal" ? (
          <Journal />
        ) : pathname === "/faq" ? (
          <Faq />
        ) : pathname === "/contact" ? (
          <Contact />
        ) : pathname.startsWith("/policies/") ? (
          <Policy kind={pathname.split("/")[2]} />
        ) : (
          <ErrorPage
            code="404"
            eyebrow="OFF THE SNACK TRAIL"
            title="A little off the snack trail"
            description="That page doesn’t exist. Taking you back to where you left off."
          />
        )}
      </main>
      <Footer />
      <BrownieCompanion />
      {cartOpen && <Cart close={() => setCartOpen(false)} />}
      <div className={"toast " + (notice ? "show" : "")} role="status">
        <Check size={18} />
        {notice}
      </div>
    </Context.Provider>
  );
}
export function ProductCard({ p }) {
  const { add, wish, wishlist, config } = useStore();
  const variants = p.variants?.length ? p.variants : [{ weight: p.weight, price: p.price, mrp: p.mrp, pieces: p.pieces || "" }];
  const [selectedWeight, setSelectedWeight] = useState(variants[0].weight);
  const [hoverAlt, setHoverAlt] = useState(false);
  const secondImage = Array.isArray(p.images) ? p.images[1] : "";
  const active = resolveVariant(p, selectedWeight);
  const badgeText = p.badge || (p.featured ? config?.settings?.featuredBadgeText || "THE GOOD STUFF" : "");
  return (
    <article className="product-card">
      <div
        className={"product-photo " + (hoverAlt && secondImage ? "showing-card" : "")}
        onMouseEnter={() => secondImage && setHoverAlt(true)}
        onMouseLeave={() => setHoverAlt(false)}
      >
        <Link to={"/product/" + p.slug}>
          <img
            src={hoverAlt && secondImage ? secondImage : p.image}
            alt={hoverAlt && secondImage ? `${p.name} — Ingredients and highlights` : p.name}
            loading="lazy"
          />
        </Link>
        {badgeText && <span className="product-badge">{badgeText}</span>}
        <button
          className={
            "wish-button " + (wishlist.includes(p.id) ? "selected" : "")
          }
          onClick={() => wish(p.id)}
          aria-label={"Save " + p.name}
        >
          <Heart size={19} />
        </button>
        {p.stock === 0 && <span className="sold-out">Back soon</span>}
      </div>
      <div className="product-topline">
        <small>{p.category}</small>
        <span>{active.weight}{active.pieces ? ` · ${active.pieces}` : ""}</span>
      </div>
      <Link to={"/product/" + p.slug}>
        <h3>{p.name}</h3>
      </Link>
      <p className="product-description">{p.description}</p>
      {variants.length > 1 && (
        <div className="pack-pills" role="group" aria-label={`Pack size for ${p.name}`}>
          {variants.map((v) => (
            <button
              key={v.weight}
              type="button"
              className={active.weight === v.weight ? "selected" : ""}
              onClick={() => setSelectedWeight(v.weight)}
            >
              {v.weight}
            </button>
          ))}
        </div>
      )}
      <div className="product-bottom">
        <strong>
          {money(active.price)} {active.mrp > active.price && <del>{money(active.mrp)}</del>}
        </strong>
        <button
          disabled={!p.stock}
          onClick={() => add(p, active.weight)}
          aria-label={"Add " + p.name + " to bag"}
        >
          {p.stock ? "Add to bag" : "Sold out"}
          <Plus size={16} />
        </button>
      </div>
    </article>
  );
}
function Shop() {
  const { products, route, config } = useStore();
  const params = new URLSearchParams(route.split("?")[1]);
  const [category, setCategory] = useState(
      params.get("category") || "All snacks",
    ),
    [genre, setGenre] = useState("All occasions"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("featured");
  useEffect(() => setCategory(params.get("category") || "All snacks"), [route]);
  const cats = [
    ...new Set([...getCategories(config), ...products.map((p) => p.category)]),
  ];
  const filtered = products
    .filter(
      (p) =>
        (category === "All snacks" || p.category === category) &&
        (genre === "All occasions" || p.genre === genre) &&
        `${p.name} ${p.ingredients} ${p.category}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : sort === "name"
            ? a.name.localeCompare(b.name)
            : Number(b.featured) - Number(a.featured),
    );
  return (
    <>
      <section className="page-banner">
        <span className="eyebrow">THE EATONE PANTRY</span>
        <h1>
          Find your happy <em>snack.</em>
        </h1>
        <p>A little something for every craving, every day.</p>
      </section>
      <section className="section shop">
        <div className="shop-toolbar">
          <label className="search-field">
            <Search size={18} />
            <input
              autoFocus={params.has("search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find your next favourite…"
              aria-label="Search products"
            />
          </label>
          <label className="select-label">
            Sort by{" "}
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </label>
        </div>
        <div className="filter-chips">
          {cats.map((c) => (
            <button
              key={c}
              className={category === c ? "selected" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="shop-meta">
          <p>
            {filtered.length} good {filtered.length === 1 ? "thing" : "things"}{" "}
            to discover
          </p>
          <label>
            Snack by occasion{" "}
            <select value={genre} onChange={(e) => setGenre(e.target.value)}>
              {[...new Set([...getGenres(config), ...products.map((p) => p.genre)])].map(
                (g) => (
                  <option key={g}>{g}</option>
                ),
              )}
            </select>
          </label>
        </div>
        {filtered.length ? (
          <div className="product-grid">
            {filtered.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        ) : (
          <Empty
            icon={Leaf}
            title={
              products.length
                ? "No snacks found. Yet."
                : "Our pantry is getting ready."
            }
            description={
              products.length
                ? "Try another category or search to find your happy snack."
                : "The first fresh batch is on its way. Follow EatOne for a peek behind the scenes."
            }
            action="Meet EatOne"
            to="/our-story"
          />
        )}
      </section>
    </>
  );
}
function Product({ slug }) {
  const { products, add, wish, wishlist, cart, config } = useStore();
  const [tab, setTab] = useState("ingredients");
  const p = products.find((p) => p.slug === slug);
  const variants = p?.variants?.length
    ? p.variants
    : p
      ? [{ weight: p.weight, price: p.price, mrp: p.mrp, pieces: p.pieces || "" }]
      : [];
  const [selectedWeight, setSelectedWeight] = useState("");
  const [imageIdx, setImageIdx] = useState(0);
  useEffect(() => {
    setSelectedWeight(variants[0]?.weight || "");
    setImageIdx(0);
  }, [p?.id]);
  useEffect(() => {
    if (p?.id)
      api(`/products/${p.id}/view`, { method: "POST", body: {} }).catch(
        () => {},
      );
  }, [p?.id]);
  if (!p)
    return (
      <ErrorPage
        code="404"
        eyebrow="SNACK UNAVAILABLE"
        title="This snack is taking a break"
        description="It may be unavailable or not yet published."
      />
    );
  const active = resolveVariant(p, selectedWeight || variants[0]?.weight);
  const inBagForProduct = cart
    .filter((x) => x.id === p.id)
    .reduce((sum, x) => sum + x.quantity, 0);
  const atMaxLimit = inBagForProduct >= MAX_PACKS_PER_PRODUCT;
  return (
    <section className="section">
      <div className="breadcrumbs">
        <Link to="/">Home</Link> / <Link to="/shop">Shop</Link> / {p.name}
      </div>
      <div className="product-detail">
        <div className="detail-image">
          {(() => {
            const gallery = [
              ...new Set(
                [p.image, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean),
              ),
            ];
            const safeIdx = imageIdx < gallery.length ? imageIdx : 0;
            const currentSrc = gallery[safeIdx] || p.image;
            const isCard = safeIdx > 0;
            return (
              <>
                <div className={"detail-gallery-main " + (isCard ? "is-card" : "")}>
                  <img
                    src={currentSrc}
                    alt={isCard ? `${p.name} — Ingredients & highlights card` : p.name}
                  />
                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="detail-gallery-nav prev"
                        aria-label="Previous product image"
                        onClick={() =>
                          setImageIdx((i) => (i - 1 + gallery.length) % gallery.length)
                        }
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className="detail-gallery-nav next"
                        aria-label="Next product image"
                        onClick={() => setImageIdx((i) => (i + 1) % gallery.length)}
                      >
                        <ChevronRight size={18} />
                      </button>
                      <span className="detail-gallery-count">
                        {safeIdx + 1} / {gallery.length}
                      </span>
                    </>
                  )}
                </div>
                {gallery.length > 1 && (
                  <div className="detail-thumbs" role="group" aria-label="Product photos">
                    {gallery.map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        className={"detail-thumb " + (idx === safeIdx ? "active" : "")}
                        aria-label={
                          idx === 0
                            ? `View ${p.name} photo`
                            : `View ${p.name} ingredients and info card`
                        }
                        aria-pressed={idx === safeIdx}
                        onClick={() => setImageIdx(idx)}
                      >
                        <img
                          src={src}
                          alt={idx === 0 ? `${p.name} thumbnail` : `${p.name} ingredients card thumbnail`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
        <div className="detail-copy">
          <span className="eyebrow">{p.category}</span>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          <div className="detail-price">
            {money(active.price)} {active.mrp > active.price && <del>{money(active.mrp)}</del>}
            <small>
              Inclusive of applicable taxes · {active.weight}
              {active.pieces ? ` (${active.pieces})` : ""}
            </small>
          </div>
          {variants.length > 1 && (
            <div className="pack-selector" role="group" aria-label="Choose pack size">
              <span className="pack-label">Pack size</span>
              <div className="pack-options">
                {variants.map((v) => (
                  <button
                    key={v.weight}
                    type="button"
                    className={"pack-option " + (active.weight === v.weight ? "selected" : "")}
                    onClick={() => setSelectedWeight(v.weight)}
                  >
                    <strong>{v.weight}</strong>
                    <span>{money(v.price)}</span>
                    {v.pieces && <small>{v.pieces}</small>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {(p.benefits || p.highlights) && (
            <div className="product-highlights">
              {[...(p.benefits ? p.benefits.split("\n") : []), ...(p.highlights ? p.highlights.split("\n") : [])]
                .map((t) => t.trim())
                .filter(Boolean)
                .map((t, idx) => (
                  <span key={`${idx}-${t}`}>
                    <Check size={15} />
                    {t}
                  </span>
                ))}
            </div>
          )}
          <div className="detail-actions">
            <button
              className="button"
              disabled={!p.stock}
              onClick={() => add(p, active.weight)}
            >
              {!p.stock
                ? "Back soon"
                : atMaxLimit
                  ? `Max ${MAX_PACKS_PER_PRODUCT} packs in bag`
                  : "Add to your snack bag"}
              <ShoppingBag size={18} />
            </button>
            <button
              className="outline-button"
              onClick={() => wish(p.id)}
              aria-label="Save to wishlist"
            >
              <Heart fill={wishlist.includes(p.id) ? "currentColor" : "none"} />
            </button>
          </div>
          <p className="stock-note">
            {p.stock > 0
              ? `${p.stock} available · A little joy, ready to go.`
              : "We’re getting the next batch ready."}
          </p>
          <div className="detail-tabs" role="tablist">
            {["ingredients", "nutrition", "care"].map((t) => (
              <button
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                key={t}
              >
                {t === "care" ? "Storage & shelf life" : t}
              </button>
            ))}
          </div>
          <div className="tab-content" role="tabpanel">
            {tab === "ingredients" ? (
              <>
                <h3>What goes into your snack</h3>
                <ul className="detail-points">
                  {String(p.ingredients || "")
                    .split(/[\n,]+/)
                    .map((s) => s.trim().replace(/\.$/, ""))
                    .filter(Boolean)
                    .map((item, idx) => (
                      <li key={idx}>
                        {item.charAt(0).toUpperCase() + item.slice(1)}
                      </li>
                    ))}
                </ul>
                <strong>Allergen information</strong>
                <ul className="detail-points">
                  {String(p.allergens || "")
                    .split(/\n+|(?<=\.)\s+/)
                    .map((s) => s.trim().replace(/\.$/, ""))
                    .filter(Boolean)
                    .map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                </ul>
              </>
            ) : tab === "nutrition" ? (
              <>
                <h3>Know your numbers</h3>
                {p.nutrition && Object.values(p.nutrition).some(Boolean) ? (
                  <dl className="nutrition">
                    {Object.entries(p.nutrition)
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                  </dl>
                ) : (
                  <p>
                    Nutrition information will be added by the EatOne team.
                  </p>
                )}
                <small>See the pack for the latest information.</small>
              </>
            ) : (
              <>
                <h3>Keep the good stuff good</h3>
                <p>{p.storage}</p>
                <strong>Shelf life</strong>
                <p>{p.shelf_life}</p>
              </>
            )}
          </div>
          <p className="fine-print">
            Please read the full ingredient and allergen information before
            ordering.
          </p>
        </div>
      </div>
    </section>
  );
}
function Wishlist() {
  const { user, products, wishlist } = useStore();
  const saved = products.filter((p) => wishlist.includes(p.id));
  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">SAVED FOR A SNACKY DAY</span>
          <h1>
            Your little <em>wishlist.</em>
          </h1>
        </div>
        <Heart size={35} strokeWidth={1} />
      </div>
      {!user ? (
        <Empty
          icon={Heart}
          title="Keep your favourites close"
          description="Sign in to save snacks and find them here anytime."
          action="Sign in"
          to="/login?next=/wishlist"
        />
      ) : saved.length ? (
        <div className="product-grid">
          {saved.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <Empty
          icon={Heart}
          title="A little room for favourites"
          description="Tap the heart on a snack to keep it here for later."
        />
      )}
    </section>
  );
}
function Cart({ close }) {
  const { cart, setCart, products, config, toast } = useStore();
  const rows = cart.map((i) => {
    const p = products.find((prod) => prod.id === i.id);
    const v = p ? resolveVariant(p, i.weight) : null;
    return { ...i, p, v, key: cartItemKey(i) };
  });
  const subtotal = rows.reduce((a, i) => a + (i.v?.price || 0) * i.quantity, 0);
  const bulkProductNames = [
    ...new Set(
      rows
        .filter(
          (i) =>
            i.p &&
            cart
              .filter((x) => x.id === i.p.id)
              .reduce((sum, x) => sum + x.quantity, 0) >= MAX_PACKS_PER_PRODUCT,
        )
        .map((i) => i.p.name),
    ),
  ];
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") close();
    };
    addEventListener("keydown", handler);
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", handler);
      document.body.style.overflow = original;
    };
  }, []);
  return (
    <div className="drawer-overlay" onClick={close}>
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <h2>
            Your happy little bag <span>({cart.reduce((s, i) => s + i.quantity, 0)})</span>
          </h2>
          <button type="button" onClick={close} aria-label="Close bag" autoFocus>
            <X />
          </button>
        </div>
        {!rows.length ? (
          <div className="cart-empty-wrap">
            <Empty
              title="A little empty. For now."
              description="Your next favourite snack is waiting to be discovered."
              onAction={() => {
                close();
                history.pushState({}, "", "/shop");
                dispatchEvent(new PopStateEvent("popstate"));
                window.scrollTo({ top: 0, behavior: "instant" });
              }}
            />
            <Link
              className="outline-button"
              to="/track-order"
              onClick={close}
              style={{ marginTop: -40, alignSelf: "center" }}
            >
              Track order <Package size={16} />
            </Link>
          </div>
        ) : (
          <>
            <p className="shipping-progress">
              Shipping is calculated from packed weight and delivery location at checkout.
            </p>
            <div className="cart-items">
              {rows.map((i) => (
                <div className="cart-item" key={i.key}>
                  {i.p ? (
                    <>
                      <img src={i.p.image} alt={i.p.name} />
                      <div>
                        <Link to={"/product/" + i.p.slug}>{i.p.name}</Link>
                        <small>{i.v.weight}</small>
                        <div className="quantity">
                          <button
                            type="button"
                            aria-label={"Decrease " + i.p.name}
                            onClick={() =>
                              setCart((c) =>
                                c
                                  .map((x) =>
                                    cartItemKey(x) === i.key
                                      ? { ...x, quantity: x.quantity - 1 }
                                      : x,
                                  )
                                  .filter((x) => x.quantity > 0),
                              )
                            }
                          >
                            <Minus size={13} />
                          </button>
                          <span>{i.quantity}</span>
                          <button
                            type="button"
                            aria-label={"Increase " + i.p.name}
                            disabled={
                              cart
                                .filter((x) => x.id === i.p.id)
                                .reduce((sum, x) => sum + x.quantity, 0) >= i.p.stock
                            }
                            onClick={() => {
                              const totalForProduct = cart
                                .filter((x) => x.id === i.p.id)
                                .reduce((sum, x) => sum + x.quantity, 0);
                              if (totalForProduct >= MAX_PACKS_PER_PRODUCT) {
                                toast(`Max ${MAX_PACKS_PER_PRODUCT} packs per item. Message us on WhatsApp for bulk orders!`);
                                return;
                              }
                              if (totalForProduct >= i.p.stock) {
                                toast("That’s all the stock available right now.");
                                return;
                              }
                              setCart((c) =>
                                c.map((x) =>
                                  cartItemKey(x) === i.key
                                    ? { ...x, quantity: x.quantity + 1 }
                                    : x,
                                ),
                              );
                            }}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <strong>{money(i.quantity * i.v.price)}</strong>
                    </>
                  ) : (
                    <p>This item is no longer available.</p>
                  )}
                  <button
                    className="remove-item"
                    onClick={() =>
                      setCart((c) => c.filter((x) => cartItemKey(x) !== i.key))
                    }
                    aria-label="Remove item"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
            <div className="cart-total">
              {bulkProductNames.length > 0 && (
                <a
                  href={bulkWhatsappUrl(config, bulkProductNames.join(", "))}
                  target="_blank"
                  rel="noreferrer"
                  className="cart-bulk-link"
                >
                  Need more than {MAX_PACKS_PER_PRODUCT}? WhatsApp for bulk orders <ArrowUpRight size={12} />
                </a>
              )}
              <div>
                <span>Subtotal</span>
                <strong>{money(subtotal)}</strong>
              </div>
              <p>Shipping calculated at checkout. Taxes included.</p>
              <Link to="/checkout" className="button">
                Continue to checkout <ArrowRight size={17} />
              </Link>
              <button className="text-link" onClick={close}>
                Keep exploring
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
function Policy({ kind }) {
  const { config } = useStore();
  const item = {
    shipping: ["Shipping & delivery", "shippingPolicy"],
    refunds: ["Returns & refunds", "refundPolicy"],
    privacy: ["Privacy policy", "privacyPolicy"],
    terms: ["Terms & conditions", "terms"],
  }[kind];
  if (!item)
    return (
      <ErrorPage
        code="404"
        eyebrow="PAGE NOT FOUND"
        title="We couldn’t find that policy"
        description="That policy page doesn’t exist."
      />
    );
  return (
    <section className="section policy">
      <span className="eyebrow">THE HELPFUL DETAILS</span>
      <h1>{item[0]}</h1>
      <p>{config?.settings[item[1]]}</p>
      <h2>Need a hand?</h2>
      <p>Contact the EatOne team with your order number.</p>
      <a
        className="button"
        href={"https://wa.me/" + config?.settings.whatsapp}
        target="_blank"
        rel="noreferrer"
      >
        Chat on WhatsApp <ArrowUpRight size={17} />
      </a>
    </section>
  );
}
function Faq() {
  const questions = [
    ["Where does EatOne deliver?", "We deliver across India where the configured courier service is available. Shipping is calculated from packed weight and destination at checkout."],
    ["How do I pay?", "Place your order, pay the exact amount using the displayed UPI details, then submit the UPI transaction ID and screenshot. The order is confirmed only after EatOne verifies the payment in the receiving account."],
    ["How do I track my order?", "Use Track order with your order ID and delivery mobile number. Courier details appear after dispatch."],
    ["How should I store the products?", "Follow the storage and best-before information on each product page and pack. Keep products sealed in a cool, dry place unless the pack says otherwise."],
    ["Where can I check ingredients and allergens?", "Every product page lists the supplied ingredients and known allergens. Contact EatOne before ordering if cross-contamination or a dietary restriction is a concern."],
    ["Can I change or cancel an order?", "Contact EatOne on WhatsApp immediately with the order ID. Changes are not guaranteed after payment verification or dispatch."],
    ["What if an item arrives damaged or incorrect?", "Contact EatOne promptly with your order ID and clear photos. Eligibility is handled under the published returns and refunds policy."],
    ["Do you offer Cash on Delivery?", "No. EatOne currently accepts online UPI payment with manual verification."],
  ];
  return <section className="section policy faq-page"><span className="eyebrow">A LITTLE HELP</span><h1>Frequently asked questions.</h1><div className="faq-list">{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>;
}
function Contact() {
  const { config } = useStore();
  const s = config?.settings || {};
  return <section className="section policy contact-page"><span className="eyebrow">SAY HELLO</span><h1>We’re here to help.</h1><p>Questions about products, allergens, payment or an order? Include your order ID when contacting us.</p><div className="contact-grid"><a className="panel" href={`https://wa.me/${s.whatsapp || "918618401072"}`} target="_blank" rel="noreferrer"><strong>WhatsApp</strong><span>Chat with EatOne</span></a><a className="panel" href={`mailto:${s.contactEmail || "eatonebusiness@gmail.com"}`}><strong>Email</strong><span>{s.contactEmail || "eatonebusiness@gmail.com"}</span></a><a className="panel" href={s.instagram || "https://www.instagram.com/eat.one1/"} target="_blank" rel="noreferrer"><strong>Instagram</strong><span>@eat.one1</span></a><div className="panel"><strong>Based in</strong><span>{s.businessAddress || "Bangalore, India"}</span></div></div></section>;
}
function Footer() {
  const { config, user } = useStore();
  const s = config?.settings;
  return (
    <footer>
      <div className="footer-top">
        <div className="footer-brand">
          <Link className="logo" to="/" aria-label="EatOne home">
            <img src="/images/eatone-logo.png" alt="EatOne — Healthy Delight Everyday" />
          </Link>
          <p>
            A little crunch. A lot of joy.
            <br />
            Your everyday feel-good snack ritual.
          </p>
          <div className="footer-social">
            <a
              href={s?.instagram || "https://www.instagram.com/eat.one1/"}
              aria-label="EatOne on Instagram"
              target="_blank"
              rel="noreferrer"
            >
              <Instagram size={19} />
            </a>
            <a
              href={"https://wa.me/" + (s?.whatsapp || "918618401072")}
              target="_blank"
              rel="noreferrer"
            >
              Say hello <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
        <div>
          <h3>The good stuff</h3>
          <Link to="/our-story">Our story</Link>
          <Link to="/about">About</Link>
          <Link to="/shop">All snacks</Link>
          <Link to="/shop?category=Nutrition%20laddoos">Nutrition laddoos</Link>
          <Link to="/shop?category=Granola">Granola</Link>
        </div>
        <div>
          <h3>A little help</h3>
          <Link to="/faq">Frequently Asked Questions</Link>
          <Link to="/policies/shipping">Shipping &amp; Delivery</Link>
          <Link to="/policies/refunds">Returns &amp; Refunds</Link>
          <Link to="/track-order">Track Your Order</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="footer-talk">
          <h3>Let’s talk snacks</h3>
          <a href={"mailto:" + (s?.contactEmail || "eatonebusiness@gmail.com")}>
            {s?.contactEmail || "eatonebusiness@gmail.com"}
          </a>
          <a
            href={s?.instagram || "https://www.instagram.com/eat.one1/"}
            target="_blank"
            rel="noreferrer"
          >
            Instagram <ArrowUpRight size={13} />
          </a>
          <a
            href={"https://wa.me/" + (s?.whatsapp || "918618401072")}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp <ArrowUpRight size={13} />
          </a>
          <p>
            <MapPin size={14} />
            {s?.businessAddress || "Bangalore, India"}
          </p>
          {s?.fssai && <p>FSSAI: {s.fssai}</p>}
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} EatOne. Made with a little extra love{" "}
          <span className="footer-heart" aria-label="love">
            ❤️
          </span>
        </span>
        <div>
          <Link to="/policies/privacy">Privacy</Link>
          <Link to="/policies/terms">Terms</Link>
        </div>
        <span className="footer-dev">
          Developed by -{" "}
          <a
            className="footer-dev-link"
            href="https://mrabhimanyu.com"
            target="_blank"
            rel="noreferrer"
          >
            mrabhimanyu.com <ArrowUpRight size={13} />
          </a>
        </span>
      </div>
    </footer>
  );
}
