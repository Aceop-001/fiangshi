import { describe, expect, it } from "vitest";
import { loadCensus } from "../src/census.js";
import { featured } from "../src/site.js";

describe("the featured seller on the home page", () => {
  it("is ALLOW in the census served today, so the card and a live check agree", () => {
    const c = loadCensus();
    const f = featured(c);
    expect(f).not.toBeNull();
    const p = c.payees.find((x) => x.payee === f!.payee.payee)!;
    expect(p.band).toBe("ALLOW");
  });
});
