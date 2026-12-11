/**
 * 테스트용 가짜 주문. 매장·주문번호·금액은 모두 지어낸 값이다.
 * 매장 ST-1042(강남역점), 영업일 2026-11-28.
 */
import type { Order, OrderItem } from "../../src/settlement/types";

const STORE = "ST-1042";
const DATE = "2026-11-28";

/** 정가 합계 86,000원 */
const threeItems = (): OrderItem[] => [
  { sku: "SK-TONER-200", name: "데모 토너 200ml", unitPrice: 24000, qty: 1 },
  { sku: "SK-CREAM-50", name: "데모 크림 50ml", unitPrice: 38000, qty: 1 },
  { sku: "SK-LOTION-150", name: "데모 로션 150ml", unitPrice: 24000, qty: 1 },
];

/** 할인 없는 주문: 토너 24,000 + 크림 38,000 = 62,000원 */
export function orderNoDiscount(): Order {
  return {
    orderId: "O20261128-1042-0031",
    storeId: STORE,
    businessDate: DATE,
    items: [
      { sku: "SK-TONER-200", name: "데모 토너 200ml", unitPrice: 24000, qty: 1 },
      { sku: "SK-CREAM-50", name: "데모 크림 50ml", unitPrice: 38000, qty: 1 },
    ],
    discounts: [],
    discountTotal: 0,
    paidTotal: 62000,
    payMethod: "CARD",
  };
}

/** 86,000원 주문, 쿠폰 CPN-WINTER10 10% → 할인 8,600원, 결제 77,400원 */
export function orderWithCoupon(): Order {
  return {
    orderId: "O20261128-1042-0087",
    storeId: STORE,
    businessDate: DATE,
    items: threeItems(),
    discounts: [{ type: "CPN", code: "CPN-WINTER10", amount: 8600 }],
    discountTotal: 8600,
    paidTotal: 77400,
    payMethod: "CARD",
  };
}

/** 86,000원 주문, 쿠폰 8,600원 + 멤버십 GOLD 5% 4,300원 → 할인 합계 12,900원 */
export function orderWithCouponAndMembership(): Order {
  return {
    orderId: "O20261128-1042-0112",
    storeId: STORE,
    businessDate: DATE,
    items: threeItems(),
    discounts: [
      { type: "CPN", code: "CPN-WINTER10", amount: 8600 },
      { type: "MBR", code: "MBR-GOLD", amount: 4300 },
    ],
    discountTotal: 12900,
    paidTotal: 73100,
    payMethod: "EASY_PAY",
  };
}

/** 3라인 주문: 33,333 / 33,333 / 49,000, 할인 10,001원 (끝전 검증용) */
export function orderWithThreeLines(): Order {
  return {
    orderId: "O20261128-1042-0153",
    storeId: STORE,
    businessDate: DATE,
    items: [
      { sku: "SK-MIST-100", name: "데모 미스트 100ml", unitPrice: 33333, qty: 1 },
      { sku: "SK-CLEANSER-150", name: "데모 클렌저 150ml", unitPrice: 33333, qty: 1 },
      { sku: "SK-SERUM-30", name: "데모 세럼 30ml", unitPrice: 49000, qty: 1 },
    ],
    discounts: [{ type: "CPN", code: "CPN-DEMO-ODD", amount: 10001 }],
    discountTotal: 10001,
    paidTotal: 105665,
    payMethod: "CARD",
  };
}
