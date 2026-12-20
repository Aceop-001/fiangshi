import { describe, expect, it } from "vitest";
import { usd } from "../src/site-theme.js";

describe("prices on the pages", () => {
  it("reads like a price: free is $0, cents from a cent up, two significant digits below", () => {
    expect(usd(0)).toBe("$0");
    expect(usd(0.05)).toBe("$0.05");
    expect(usd(0.8)).toBe("$0.80");
    expect(usd(0.002)).toBe("$0.002");
    expect(usd(0.001)).toBe("$0.001");
    expect(usd(0.00035)).toBe("$0.00035");
    expect(usd(0.0123)).toBe("$0.01");
    expect(usd(null)).toBe("unknown");
  });
});
