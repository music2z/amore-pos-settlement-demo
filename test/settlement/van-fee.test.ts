import { describe, expect, it } from "vitest";
import { calcVanFee, sumVanFees } from "../../src/settlement/van-fee";
import type { PayMethod } from "../../src/settlement/types";

describe("VAN 수수료", () => {
  it("카드 승인 건당 110원", () => {
    expect(calcVanFee({ payMethod: "CARD", kind: "APPROVE" })).toBe(110);
  });

  it("카드 취소도 건당 110원", () => {
    expect(calcVanFee({ payMethod: "CARD", kind: "CANCEL" })).toBe(110);
  });

  it("간편결제 승인 건당 90원", () => {
    expect(calcVanFee({ payMethod: "EASY_PAY", kind: "APPROVE" })).toBe(90);
  });

  it("현금은 수수료 없음, 현금영수증은 30원", () => {
    expect(calcVanFee({ payMethod: "CASH", kind: "APPROVE" })).toBe(0);
    expect(calcVanFee({ payMethod: "CASH_RECEIPT", kind: "APPROVE" })).toBe(30);
  });

  it("여러 건 합계", () => {
    expect(
      sumVanFees([
        { payMethod: "CARD", kind: "APPROVE" },
        { payMethod: "CARD", kind: "CANCEL" },
        { payMethod: "EASY_PAY", kind: "APPROVE" },
        { payMethod: "CASH", kind: "APPROVE" },
      ]),
    ).toBe(310);
  });

  it("알 수 없는 결제수단은 오류", () => {
    expect(() => calcVanFee({ payMethod: "POINT" as PayMethod, kind: "APPROVE" })).toThrow(/결제수단/);
  });
});
