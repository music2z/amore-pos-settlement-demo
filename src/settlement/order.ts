import { calcCouponDiscount } from "./coupon";
import { calcMembershipDiscount } from "./membership-discount";
import type { AppliedDiscount, Coupon, MembershipGrade, Order, OrderItem, PayMethod } from "./types";

export interface BuildOrderInput {
  orderId: string;
  storeId: string;
  businessDate: string;
  items: OrderItem[];
  payMethod: PayMethod;
  coupon?: Coupon;
  grade?: MembershipGrade;
}

export function grossOf(items: OrderItem[]): number {
  return items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
}

/** 쿠폰·멤버십 할인을 모두 정가 합계 기준으로 계산해 주문을 만든다. */
export function buildOrder(input: BuildOrderInput): Order {
  const gross = grossOf(input.items);
  const discounts: AppliedDiscount[] = [];
  if (input.coupon) {
    const amount = calcCouponDiscount(gross, input.coupon, input.businessDate);
    if (amount > 0) discounts.push({ type: "CPN", code: input.coupon.code, amount });
  }
  if (input.grade) {
    const amount = calcMembershipDiscount(gross, input.grade);
    if (amount > 0) discounts.push({ type: "MBR", code: `MBR-${input.grade}`, amount });
  }
  const discountTotal = Math.min(
    discounts.reduce((s, d) => s + d.amount, 0),
    gross,
  );
  return {
    orderId: input.orderId,
    storeId: input.storeId,
    businessDate: input.businessDate,
    items: input.items,
    discounts,
    discountTotal,
    paidTotal: gross - discountTotal,
    payMethod: input.payMethod,
  };
}
