import { describe, expect, test } from "bun:test";
import {
  JsonBodyError,
  readBoundedJsonBody,
  readBoundedTextBody,
} from "./http-body";

describe("http-body bounded readers", () => {
  test("membaca JSON valid di bawah batas ukuran", async () => {
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ ok: true, count: 3 }),
    });
    const data = await readBoundedJsonBody<{ ok: boolean; count: number }>(
      req,
      1024,
    );
    expect(data).toEqual({ ok: true, count: 3 });
  });

  test("menolak Content-Type selain application/json dengan 415", async () => {
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: '{"ok":true}',
    });
    await expect(readBoundedJsonBody(req, 1024)).rejects.toMatchObject({
      name: "JsonBodyError",
      status: 415,
    });
  });

  test("menolak payload melebihi batas byte dengan 413 (stream tanpa content-length)", async () => {
    const huge = "a".repeat(2048);
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: huge }),
    });
    await expect(readBoundedJsonBody(req, 512)).rejects.toMatchObject({
      name: "JsonBodyError",
      status: 413,
    });
  });

  test("menolak content-length deklaratif melebihi batas dengan 413", async () => {
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": "999999",
      },
      body: "{}",
    });
    await expect(readBoundedTextBody(req, 1024)).rejects.toBeInstanceOf(
      JsonBodyError,
    );
  });

  test("mengizinkan body kosong saat allowEmpty = true", async () => {
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
    });
    const data = await readBoundedJsonBody<Record<string, never>>(req, 1024, {
      allowEmpty: true,
    });
    expect(data).toEqual({});
  });

  test("menolak JSON rusak dengan 400", async () => {
    const req = new Request("http://localhost:3000/api/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });
    await expect(readBoundedJsonBody(req, 1024)).rejects.toMatchObject({
      status: 400,
    });
  });
});
