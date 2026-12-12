import React, { useEffect, useState } from "react";
import { ArrowUpRight, Leaf, RefreshCw } from "lucide-react";

export function navigateHome(hard = false) {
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
  description = "The page you’re looking for may have moved or doesn’t exist. Let’s take you back to EatOne’s kitchen.",
  redirectSeconds = 4,
  autoRedirect = true,
  hardRedirect = false,
  standalone = false,
  onRetry,
}) {
  const [secondsLeft, setSecondsLeft] = useState(redirectSeconds);

  useEffect(() => {
    if (!autoRedirect) return;
    setSecondsLeft(redirectSeconds);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigateHome(hardRedirect);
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
              navigateHome(true);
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
              Redirecting to the EatOne homepage in{" "}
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
            onClick={() => navigateHome(hardRedirect)}
          >
            Go to Homepage
            <ArrowUpRight size={17} />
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
          description="Don’t worry — your cart is safe. We’re taking you back to the EatOne homepage."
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
