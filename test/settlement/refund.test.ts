/**
 * calcRefundAmount 테스트.
 *
 * 환불 금액은 "고객이 실제로 낸 돈" 기준이어야 한다.
 * - 할인 없는 주문: 단가 × 수량 그대로.
 * - 전액환불: 결제 금액(paidTotal)과 같아야 한다.
 * - 할인 있는 주문의 부분환불: 주문 할인(discountTotal)을
 *   라인 금액 비율로 안분한 만큼 빼야 한다.
 *
 * 금액은 모두 원(KRW), 정수.
 * 호출 경로: RefundService.partial() → calcRefundAmount()
 * 주문 데이터는 test/fixtures/orders.ts 참고 (모두 가짜 데이터).
 */
import { describe, expect, it } from "vitest";
import { calcRefundAmount } from "../../src/settlement/refund";
import {
  orderNoDiscount,
  orderWithCoupon,
  orderWithCouponAndMembership,
  orderWithThreeLines,
} from "../fixtures/orders";

describe("calcRefundAmount", () => {
  it("할인 없는 주문의 부분환불", () => {
    const order = orderNoDiscount(); // 62,000원, 할인 없음
    const refund = calcRefundAmount(order, [{ sku: "SK-TONER-200", qty: 1 }]);
    expect(refund).toBe(24000);
  });

  it("전액환불은 결제 금액과 같다", () => {
    const order = orderNoDiscount();
    const refund = calcRefundAmount(order, [
      { sku: "SK-TONER-200", qty: 1 },
      { sku: "SK-CREAM-50", qty: 1 },
    ]);
    expect(refund).toBe(order.paidTotal);
  });

  // DEMO-121: ST-1042 11/28 정산에서 부분환불 3건이 할인분만큼
  // 과다 환불되어 SETL 과 ₩3,200 어긋남.
  // 토너 24,000원 라인에 안분되는 할인은
  //   8,600 × 24,000 / 86,000 = 2,400원
  // 이므로 환불 금액은 24,000 − 2,400 = 21,600원이어야 한다.
  // (orderWithCouponAndMembership 는 멤버십 할인 케이스용)

  it("쿠폰 할인 주문의 부분환불은 할인 안분액을 뺀다", () => {
    const order = orderWithCoupon(); // 86,000원, CPN-WINTER10 10% → 할인 8,600원
    const refund = calcRefundAmount(order, [{ sku: "SK-TONER-200", qty: 1 }]);
    expect(refund).toBe(21600);
  });

  describe("기준서 4.2 끝전 처리 (3라인)", () => {
    // 라인 10,000 / 10,000 / 10,001 (합 30,001), 할인 100원
    // 안분: 100×10000/30001=33.33→33, 33, 100×10001/30001=33.33→33 → 합 99
    // 끝전 = 99−100 = −1 → 금액이 가장 큰 3번째 라인에 가산 → 34
    const oddOrder = () => ({
      orderId: "O-TEST-ODD",
      storeId: "ST-1042",
      businessDate: "2026-11-28",
      items: [
        { sku: "A", name: "A", unitPrice: 10000, qty: 1 },
        { sku: "B", name: "B", unitPrice: 10000, qty: 1 },
        { sku: "C", name: "C", unitPrice: 10001, qty: 1 },
      ],
      discounts: [],
      discountTotal: 100,
      paidTotal: 29901,
      payMethod: "CARD" as const,
    });

    it("끝전은 최대 금액 라인(C)에 붙는다", () => {
      const o = oddOrder();
      expect(calcRefundAmount(o, [{ sku: "C", qty: 1 }])).toBe(10001 - 34); // 9967
      expect(calcRefundAmount(o, [{ sku: "A", qty: 1 }])).toBe(10000 - 33); // 9967
      expect(calcRefundAmount(o, [{ sku: "B", qty: 1 }])).toBe(10000 - 33); // 9967
    });

    it("전액환불은 paidTotal 과 일치한다", () => {
      const o = oddOrder();
      const all = o.items.map((i) => ({ sku: i.sku, qty: i.qty }));
      expect(calcRefundAmount(o, all)).toBe(29901);
      expect(calcRefundAmount(o, all)).toBe(o.paidTotal);
    });

    it("끝전 동률이면 먼저 나온 라인에 붙는다", () => {
      // 라인 10,000 ×3, 할인 100: 각 33.33→33, 합 99, 끝전 −1 → 첫 라인 34
      const o = oddOrder();
      o.items = [
        { sku: "A", name: "A", unitPrice: 10000, qty: 1 },
        { sku: "B", name: "B", unitPrice: 10000, qty: 1 },
        { sku: "C", name: "C", unitPrice: 10000, qty: 1 },
      ];
      o.paidTotal = 29900;
      expect(calcRefundAmount(o, [{ sku: "A", qty: 1 }])).toBe(10000 - 34);
      expect(calcRefundAmount(o, [{ sku: "B", qty: 1 }])).toBe(10000 - 33);
      expect(calcRefundAmount(o, [{ sku: "C", qty: 1 }])).toBe(10000 - 33);
    });

    it("fixture 3라인(33,333/33,333/49,000, 할인 10,001) 안분과 전액환불", () => {
      // 할인: 2882 / 2882 / 4237 (합 10,001, 끝전 0)
      const o = orderWithThreeLines();
      expect(calcRefundAmount(o, [{ sku: "SK-MIST-100", qty: 1 }])).toBe(33333 - 2882);
      expect(calcRefundAmount(o, [{ sku: "SK-SERUM-30", qty: 1 }])).toBe(49000 - 4237);
      const all = o.items.map((i) => ({ sku: i.sku, qty: i.qty }));
      expect(calcRefundAmount(o, all)).toBe(o.paidTotal);
    });
  });
});
