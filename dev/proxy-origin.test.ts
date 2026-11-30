import { describe, expect, it } from "vitest";
import { getDevelopmentProxyOrigin } from "./proxy-origin";
const target = "https://api.diafanis.app.br";

describe("Origem no proxy de desenvolvimento", () => {
  it.each(["localhost:5173", "127.0.0.1:5173", "[::1]:5173"])(
    "encaminha somente a origem do próprio servidor %s",
    (host) => {
      expect(getDevelopmentProxyOrigin(`http://${host}`, host, target)).toBe(
        target,
      );
    },
  );
  it.each([
    ["https://evil.example", "localhost:5173"],
    ["http://localhost:5174", "localhost:5173"],
    ["http://127.0.0.1:5173", "localhost:5173"],
    ["http://localhost.evil.example:5173", "localhost.evil.example:5173"],
    ["http://localhost:5173@evil.example", "localhost:5173"],
    ["http://evil@localhost:5173", "localhost:5173"],
    ["http://localhost:5173/path", "localhost:5173"],
    ["http://localhost:5173?other=1", "localhost:5173"],
    ["null", "localhost:5173"],
  ])("não promove a origem %s a confiável", (origin, host) => {
    expect(getDevelopmentProxyOrigin(origin, host, target)).toBeNull();
  });
  it("preserva requisições sem Origin ou Host", () => {
    expect(
      getDevelopmentProxyOrigin(undefined, "localhost:5173", target),
    ).toBeNull();
    expect(
      getDevelopmentProxyOrigin("http://localhost:5173", undefined, target),
    ).toBeNull();
  });
});
