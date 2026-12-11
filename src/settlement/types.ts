/** 정산 모듈 공통 타입. 금액 단위는 모두 원(KRW), 정수. */

export type PayMethod = "CARD" | "EASY_PAY" | "CASH" | "CASH_RECEIPT";

export interface OrderItem {
  sku: string;
  name: string;
  unitPrice: number;
  qty: number;
}

/** CPN = 쿠폰 할인, MBR = 멤버십(등급) 할인 */
export type DiscountType = "CPN" | "MBR";

export interface AppliedDiscount {
  type: DiscountType;
  code: string;
  amount: number;
}

export interface Order {
  orderId: string;
  storeId: string;
  businessDate: string; // YYYY-MM-DD
  items: OrderItem[];
  discounts: AppliedDiscount[];
  /** 주문 단위 할인 합계 (쿠폰 + 멤버십) */
  discountTotal: number;
  /** 실제 결제 금액 = 정가 합계 − discountTotal */
  paidTotal: number;
  payMethod: PayMethod;
}

export interface RefundLine {
  sku: string;
  qty: number;
}

export interface Coupon {
  code: string;
  kind: "RATE" | "AMOUNT";
  /** RATE 이면 %, AMOUNT 이면 원 */
  value: number;
  minOrderAmount: number;
  maxDiscount?: number;
  validFrom: string;
  validTo: string;
}

export type MembershipGrade = "BASIC" | "SILVER" | "GOLD" | "VIP";
