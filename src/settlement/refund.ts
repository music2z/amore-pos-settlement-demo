/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/** 환불 금액 = 환불 라인 금액 합(gross) − 주문 할인을 gross 비율로 안분한 값 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const gross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const orderGross = order.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (orderGross <= 0) return gross;
  // 전액환불(gross === orderGross)이면 정확히 discountTotal 이 빠진다.
  const discount = Math.round((order.discountTotal * gross) / orderGross);
  return gross - discount;
}
