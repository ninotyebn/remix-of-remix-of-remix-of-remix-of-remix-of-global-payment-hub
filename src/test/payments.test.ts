import { describe, expect, it } from "vitest";
import { canMoveMoneyOut } from "@/lib/payments";

describe("payout / withdraw rule", () => {
  it("blocks unverified and pending accounts", () => {
    expect(canMoveMoneyOut("unverified")).toBe(false);
    expect(canMoveMoneyOut("pending")).toBe(false);
  });
  it("allows verified accounts", () => {
    expect(canMoveMoneyOut("verified")).toBe(true);
  });
});
