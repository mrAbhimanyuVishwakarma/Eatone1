import React, { useEffect, useRef, useState } from "react";
import { Link, useStore } from "./App";

const FALLBACK_SNACKS = [
  { name: "Multi-Nutrition Ladoos", slug: "multi-nutritional-ladoo", image: "/images/products/multi-nutrition-ladoo.png" },
  { name: "Chocolate Hazelnut Sugar-Free Ladoos", slug: "choco-hazelnut-ladoo", image: "/images/products/choco-hazelnut-ladoo.png" },
  { name: "Weight-Management Granola", slug: "granola-for-healthy-breakfast", image: "/images/products/granola.png" },
  { name: "Wedding Glow Ladoos", slug: "wedding-glow-ladoos", image: "/images/products/wedding-glow-ladoo.png" },
];

const MUNCH_VERBS = ["Munching", "Nibbling", "Loving", "Tasting", "Enjoying"];

export default function BrownieCompanion() {
  const { products, cart } = useStore();
  const [munching, setMunching] = useState(false);
  const [moving, setMoving] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [facing, setFacing] = useState(-1);
  const [pos, setPos] = useState(() => ({
    x: typeof window !== "undefined" ? Math.max(24, window.innerWidth - 130) : 900,
    y: typeof window !== "undefined" ? Math.max(96, window.innerHeight - 130) : 520,
  }));
  const [snack, setSnack] = useState(null);
  const posRef = useRef(pos);
  const prevCartCount = useRef(cart.reduce((s, i) => s + i.quantity, 0));

  const snackPool = products.length ? products : FALLBACK_SNACKS;

  function pickSnack(specificProduct) {
    const chosen =
      specificProduct || snackPool[Math.floor(Math.random() * snackPool.length)];
    if (!chosen) return;
    const verb = MUNCH_VERBS[Math.floor(Math.random() * MUNCH_VERBS.length)];
    const shortName = chosen.name.split("(")[0].trim();
    setSnack({ name: `${verb} ${shortName}!`, slug: chosen.slug, image: chosen.image });
    setMunching(true);
    setTimeout(() => setMunching(false), 4900);
  }

  useEffect(() => {
    const total = cart.reduce((s, i) => s + i.quantity, 0);
    if (total > prevCartCount.current) {
      const last = cart[cart.length - 1];
      const match = products.find((p) => p.id === last?.id);
      if (match) pickSnack(match);
    }
    prevCartCount.current = total;
  }, [cart, products]);

  useEffect(() => {
    if (hovered) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return;

    const move = () => {
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(320, window.innerHeight);
      const nextX = Math.round(24 + Math.random() * Math.max(40, w - 150));
      const nextY = Math.round(92 + Math.random() * Math.max(40, h - 200));
      setFacing(nextX < posRef.current.x ? -1 : 1);
      posRef.current = { x: nextX, y: nextY };
      setMoving(true);
      setPos({ x: nextX, y: nextY });
      setTimeout(() => {
        setMoving(false);
        pickSnack();
      }, 3100);
    };

    const initial = setTimeout(() => pickSnack(), 1500);
    const roamTimer = setInterval(move, 8500);
    return () => {
      clearTimeout(initial);
      clearInterval(roamTimer);
    };
  }, [hovered, products.length]);

  const sprite = moving
    ? "/images/brownie/roam-walk.webp"
    : "/images/brownie/eat-snack.webp";

  return (
    <div
      className="brownie-stage"
      aria-live="off"
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }}
    >
      <div
        className={"brownie-buddy" + (munching ? " munching" : "")}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {snack && (
          <Link
            to={snack.slug ? "/product/" + snack.slug : "/shop"}
            className="brownie-popup"
            title={`Open ${snack.name}`}
          >
            <img src={snack.image} alt="" />
            <span>{snack.name}</span>
          </Link>
        )}
        <a
          href="https://watertrackerbrownie.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="brownie-link"
          aria-label="Meet Brownie from Water Tracker — opens in a new tab"
          title="Click to visit Water Tracker Brownie!"
        >
          <img
            src={sprite}
            alt="Brownie character exploring EatOne"
            style={{ transform: `scaleX(${facing})` }}
          />
        </a>
      </div>
    </div>
  );
}
