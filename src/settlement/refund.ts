/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 단가 × 수량 합계
 *   − 주문 할인(discountTotal) 중 환불 라인 몫 (라인 금액 비율로 안분, 원 단위 반올림)
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const gross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);

  const orderItemsTotal = order.items.reduce(
    (sum, i) => sum + i.unitPrice * i.qty,
    0,
  );
  const discountTotal = order.discountTotal ?? 0;
  if (discountTotal === 0 || orderItemsTotal === 0) {
    return gross;
  }

  const allocatedDiscount = Math.round(
    (discountTotal * gross) / orderItemsTotal,
  );
  return gross - allocatedDiscount;
}
