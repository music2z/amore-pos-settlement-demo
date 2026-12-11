import type { Coupon } from "./types";

export const COUPONS: Record<string, Coupon> = {
  "CPN-WINTER10": {
    code: "CPN-WINTER10",
    kind: "RATE",
    value: 10,
    minOrderAmount: 30000,
    maxDiscount: 20000,
    validFrom: "2026-11-01",
    validTo: "2027-01-31",
  },
  "CPN-WELCOME3000": {
    code: "CPN-WELCOME3000",
    kind: "AMOUNT",
    value: 3000,
    minOrderAmount: 20000,
    validFrom: "2026-01-01",
    validTo: "2026-12-31",
  },
};

export function isCouponValid(coupon: Coupon, businessDate: string): boolean {
  return coupon.validFrom <= businessDate && businessDate <= coupon.validTo;
}

/** 쿠폰 할인액. 정률은 원 단위 버림, 한도·주문금액을 넘지 않는다. */
export function calcCouponDiscount(gross: number, coupon: Coupon, businessDate: string): number {
  if (!isCouponValid(coupon, businessDate)) return 0;
  if (gross < coupon.minOrderAmount) return 0;
  const raw = coupon.kind === "RATE" ? Math.floor((gross * coupon.value) / 100) : coupon.value;
  const capped = coupon.maxDiscount !== undefined ? Math.min(raw, coupon.maxDiscount) : raw;
  return Math.min(capped, gross);
}
