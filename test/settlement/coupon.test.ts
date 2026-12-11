import { describe, expect, it } from "vitest";
import { COUPONS, calcCouponDiscount, isCouponValid } from "../../src/settlement/coupon";
import type { Coupon } from "../../src/settlement/types";

const WINTER = COUPONS["CPN-WINTER10"];
const WELCOME = COUPONS["CPN-WELCOME3000"];
const DATE = "2026-11-28";

describe("calcCouponDiscount", () => {
  it("정률 쿠폰 CPN-WINTER10 은 10% 할인", () => {
    expect(calcCouponDiscount(86000, WINTER, DATE)).toBe(8600);
  });

  it("정률 할인은 원 단위 버림", () => {
    expect(calcCouponDiscount(45678, WINTER, DATE)).toBe(4567);
  });

  it("최대 할인 한도를 넘지 않는다", () => {
    expect(calcCouponDiscount(300000, WINTER, DATE)).toBe(20000);
  });

  it("최소 주문금액 미만이면 할인 0", () => {
    expect(calcCouponDiscount(29999, WINTER, DATE)).toBe(0);
  });

  it("최소 주문금액과 같으면 적용", () => {
    expect(calcCouponDiscount(30000, WINTER, DATE)).toBe(3000);
  });

  it("정액 쿠폰은 금액 그대로 할인", () => {
    expect(calcCouponDiscount(50000, WELCOME, DATE)).toBe(3000);
  });

  it("정액 할인은 주문금액을 넘지 않는다", () => {
    const big: Coupon = { ...WELCOME, code: "CPN-DEMO-BIG", value: 10000, minOrderAmount: 0 };
    expect(calcCouponDiscount(7000, big, DATE)).toBe(7000);
  });

  it("유효기간 전이면 할인 0", () => {
    expect(isCouponValid(WINTER, "2026-10-31")).toBe(false);
    expect(calcCouponDiscount(86000, WINTER, "2026-10-31")).toBe(0);
  });

  it("유효기간 마지막 날까지 적용", () => {
    expect(calcCouponDiscount(86000, WINTER, "2027-01-31")).toBe(8600);
  });
});
