import app from "../server/index.mjs";

export default function handler(req, res) {
  const path = Array.isArray(req.query.path)
    ? req.query.path.join("/")
    : req.query.path;
  if (path) {
    const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost").split(",")[0].trim();
    const url = new URL(req.url, `${proto}://${host}`);
    url.searchParams.delete("path");
    req.url =
      "/api/" +
      path +
      (url.searchParams.size ? "?" + url.searchParams.toString() : "");
  }
  return app(req, res);
}
