// This loader is only used by the isolated API test process.
export function resolve(specifier, context, nextResolve) {
  if (specifier === "@vercel/blob") return { url: import.meta.url, shortCircuit: true };
  return nextResolve(specifier, context);
}

const files = new Map();

export async function put(pathname, data, options) {
  if (options.access !== "private") throw new Error("Proofs must be stored privately");
  files.set(pathname, { data, contentType: options.contentType });
  return { pathname };
}

export async function get(pathname, options) {
  const file = files.get(pathname);
  if (options.access !== "private" || !file) return null;
  return {
    statusCode: 200,
    stream: new Blob([file.data]).stream(),
    blob: { size: file.data.length, contentType: file.contentType },
  };
}

export async function del(pathname) {
  files.delete(pathname);
}
