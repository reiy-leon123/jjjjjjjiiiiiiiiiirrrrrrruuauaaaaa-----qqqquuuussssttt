import { describe, expect, test } from "bun:test";
import { assertSameOriginMutation, isSameOriginMutation } from "./origin-guard";

describe("origin-guard", () => {
  test("mengizinkan permintaan dengan Origin yang sama", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    expect(isSameOriginMutation(req)).toBe(true);
    expect(assertSameOriginMutation(req)).toBeNull();
  });

  test("menolak permintaan lintas origin", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isSameOriginMutation(req)).toBe(false);
    const res = assertSameOriginMutation(req);
    expect(res?.status).toBe(403);
  });

  test("menerima fallback Referer same-origin saat Origin absen dan menolak Referer asing", () => {
    const okReq = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { referer: "http://localhost:3000/create-character" },
    });
    expect(isSameOriginMutation(okReq)).toBe(true);

    const badReq = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { referer: "https://attacker.example/form" },
    });
    expect(isSameOriginMutation(badReq)).toBe(false);
  });

  test("menolak mutasi tanpa Origin maupun Referer", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
    });
    expect(isSameOriginMutation(req)).toBe(false);
  });
});
