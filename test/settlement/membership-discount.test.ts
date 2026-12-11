import { describe, expect, it } from "vitest";
import { COUPONS } from "../../src/settlement/coupon";
import { calcMembershipDiscount } from "../../src/settlement/membership-discount";
import { buildOrder } from "../../src/settlement/order";
import type { MembershipGrade } from "../../src/settlement/types";

describe("calcMembershipDiscount", () => {
  it("BASIC 등급은 할인 없음", () => {
    expect(calcMembershipDiscount(86000, "BASIC")).toBe(0);
  });

  it("SILVER 등급은 3%", () => {
    expect(calcMembershipDiscount(86000, "SILVER")).toBe(2580);
  });

  it("GOLD 등급은 5%", () => {
    expect(calcMembershipDiscount(86000, "GOLD")).toBe(4300);
  });

  it("VIP 등급은 10%, 원 단위 버림", () => {
    expect(calcMembershipDiscount(12345, "VIP")).toBe(1234);
  });

  it("0원 주문은 할인 0", () => {
    expect(calcMembershipDiscount(0, "VIP")).toBe(0);
  });

  it("알 수 없는 등급은 오류", () => {
    expect(() => calcMembershipDiscount(10000, "DIAMOND" as MembershipGrade)).toThrow(/등급/);
  });

  it("쿠폰과 함께 쓰면 둘 다 정가 기준으로 계산해 discountTotal 에 합산", () => {
    const order = buildOrder({
      orderId: "O-DEMO-1",
      storeId: "ST-1042",
      businessDate: "2026-11-28",
      payMethod: "CARD",
      items: [
        { sku: "SK-TONER-200", name: "데모 토너", unitPrice: 24000, qty: 1 },
        { sku: "SK-CREAM-50", name: "데모 크림", unitPrice: 38000, qty: 1 },
        { sku: "SK-LOTION-150", name: "데모 로션", unitPrice: 24000, qty: 1 },
      ],
      coupon: COUPONS["CPN-WINTER10"],
      grade: "GOLD",
    });
    expect(order.discounts.map((d) => d.type)).toEqual(["CPN", "MBR"]);
    expect(order.discountTotal).toBe(12900);
    expect(order.paidTotal).toBe(73100);
  });
});
