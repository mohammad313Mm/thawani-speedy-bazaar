import { describe, it, expect } from "bun:test";
import { fetchAllPages } from "./fetch-all";

const source = (total) => (from, to) =>
  Promise.resolve({
    data: Array.from({ length: total }, (_, i) => i).slice(from, to + 1),
    error: null,
  });

describe("order lists return every stored row", () => {
  it("returns all 243 orders, not just the newest 200", async () => {
    expect((await fetchAllPages(source(243), 200)).length).toBe(243);
  });
  it("stops after an exactly full last page", async () => {
    expect((await fetchAllPages(source(400), 200)).length).toBe(400);
  });
  it("surfaces a database error instead of a short list", async () => {
    await expect(
      fetchAllPages(() => Promise.resolve({ data: null, error: { message: "boom" } })),
    ).rejects.toThrow("boom");
  });
});
