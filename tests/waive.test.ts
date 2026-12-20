import { describe, expect, it } from "vitest";
import { waiveCharge } from "../src/api/server.js";
import { Settlement } from "../src/core/types.js";
import { paymentResponse } from "../src/adapters/x402.js";

describe("never charged for an answer the model could not give", () => {
  it("waives a live charge when any paid answer is degraded", () => {
    expect(waiveCharge([true], "live")).toBe(true);
    expect(waiveCharge([false, true], "live")).toBe(true); // a batch is one payment: one degraded item waives it
  });
  it("charges a full answer, and dry-run never charges anyway", () => {
    expect(waiveCharge([false], "live")).toBe(false);
    expect(waiveCharge([true], "dry-run")).toBe(false);
  });
  it("a receipt can record the charge as waived, and the response header says it was not charged", () => {
    expect(Settlement.parse("waived")).toBe("waived");
    const h = JSON.parse(Buffer.from(paymentResponse("eip155:8453", "0xabc", true), "base64").toString("utf8"));
    expect(h).toMatchObject({ success: false, transaction: null, settlement: "waived" });
  });
});
