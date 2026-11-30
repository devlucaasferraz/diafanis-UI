/** Translate only a same-origin loopback request handled by this dev server. */
export function getDevelopmentProxyOrigin(
  origin: string | undefined,
  host: string | undefined,
  target: string,
): string | null {
  if (!origin || !host) return null;
  try {
    const incoming = new URL(origin);
    if (
      !["http:", "https:"].includes(incoming.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(incoming.hostname) ||
      incoming.host.toLowerCase() !== host.toLowerCase() ||
      incoming.username ||
      incoming.password ||
      incoming.pathname !== "/" ||
      incoming.search ||
      incoming.hash
    )
      return null;
    const upstream = new URL(target);
    return ["http:", "https:"].includes(upstream.protocol)
      ? upstream.origin
      : null;
  } catch {
    return null;
  }
}
