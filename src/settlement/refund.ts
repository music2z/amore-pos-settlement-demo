/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/** 환불 금액 = 환불 라인 합계 − 주문 할인 안분액 (원 단위 정수) */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const gross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const orderTotal = order.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (!order.discountTotal || orderTotal === 0) return gross;
  // 전액환불(gross === orderTotal)이면 안분액 = discountTotal 이므로 paidTotal 과 일치
  const share = Math.round((order.discountTotal * gross) / orderTotal);
  return gross - share;
}
