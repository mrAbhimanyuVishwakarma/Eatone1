import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Leaf, RefreshCw } from "lucide-react";

const LAST_ROUTE_KEY = "eatone-last-route";

export function recordLastValidRoute(route) {
  try {
    sessionStorage.setItem(LAST_ROUTE_KEY, route);
  } catch {}
}

export function getPreviousEatonePage() {
  if (typeof window === "undefined") return "";
  const current = window.location.pathname + window.location.search;
  try {
    const stored = sessionStorage.getItem(LAST_ROUTE_KEY);
    if (stored && stored !== current) return stored;
  } catch {}
  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (
        refUrl.origin === window.location.origin &&
        refUrl.pathname + refUrl.search !== current
      ) {
        return refUrl.pathname + refUrl.search;
      }
    }
  } catch {}
  return "";
}

export function navigateBackOrHome(hard = false) {
  const prev = getPreviousEatonePage();
  if (prev) {
    if (hard) {
      window.location.replace(prev);
      return;
    }
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    history.replaceState({}, "", prev);
    dispatchEvent(new PopStateEvent("popstate"));
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  if (hard) {
    window.location.replace("/");
    return;
  }
  history.replaceState({}, "", "/");
  dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "instant" });
}

export function ErrorPage({
  code = "404",
  eyebrow = "OFF THE SNACK TRAIL",
  title = "We couldn’t find that page.",
  description = "The page you’re looking for may have moved or doesn’t exist.",
  redirectSeconds = 4,
  autoRedirect = true,
  hardRedirect = false,
  standalone = false,
  onRetry,
}) {
  const [secondsLeft, setSecondsLeft] = useState(redirectSeconds);
  const hasPrevious = useMemo(() => Boolean(getPreviousEatonePage()), []);

  useEffect(() => {
    if (!autoRedirect) return;
    setSecondsLeft(redirectSeconds);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigateBackOrHome(hardRedirect);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [autoRedirect, hardRedirect, redirectSeconds]);

  const progress =
    autoRedirect && redirectSeconds > 0
      ? Math.max(0, Math.min(100, ((redirectSeconds - secondsLeft) / redirectSeconds) * 100))
      : 100;

  return (
    <section
      className={
        standalone
          ? "eatone-error-page eatone-error-standalone"
          : "eatone-error-page"
      }
      role="alert"
      aria-live="polite"
    >
      <div className="eatone-error-card">
        {standalone && (
          <a
            href="/"
            className="eatone-error-logo"
            aria-label="EatOne home"
            onClick={(e) => {
              e.preventDefault();
              window.location.replace("/");
            }}
          >
            <img
              src="/images/eatone-logo.png"
              alt="EatOne — Healthy Delight Everyday"
            />
          </a>
        )}
        <div className="eatone-error-badge" aria-hidden="true">
          <Leaf size={24} strokeWidth={1.6} />
          <span>{code}</span>
        </div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>

        {autoRedirect && (
          <div className="eatone-error-redirect">
            <div className="eatone-error-countdown">
              {hasPrevious
                ? "Redirecting to previous page in "
                : "Redirecting to the EatOne homepage in "}
              <strong>{secondsLeft}s</strong>…
            </div>
            <div className="eatone-error-progress" aria-hidden="true">
              <div
                className="eatone-error-progress-bar"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="eatone-error-actions">
          <button
            type="button"
            className="button"
            onClick={() => navigateBackOrHome(hardRedirect)}
          >
            {hasPrevious ? (
              <>
                <ArrowLeft size={17} />
                Go Back
              </>
            ) : (
              <>
                Go to Homepage
                <ArrowUpRight size={17} />
              </>
            )}
          </button>
          {onRetry && (
            <button
              type="button"
              className="outline-button"
              onClick={onRetry}
            >
              <RefreshCw size={15} />
              Try again
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("EatOne UI error boundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorPage
          code="Oops"
          eyebrow="KITCHEN HICCUP"
          title="Something unexpected happened."
          description="Don’t worry — your cart is safe. We’re taking you back."
          autoRedirect={true}
          hardRedirect={true}
          standalone={true}
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}
