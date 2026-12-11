/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, OrderItem, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 단가 × 수량 합계
 *   − 환불 라인들의 주문 할인 몫 합
 *
 * 주문 할인은 전 라인에 금액 비율로 안분하고 각 라인 몫은 원 단위 ROUND_HALF_UP 으로 반올림한다.
 * 반올림 잔여(끝전)는 금액이 가장 큰 라인에 붙인다.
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

  const itemShares = allocateOrderDiscount(
    order.items,
    discountTotal,
    orderItemsTotal,
  );

  const refundDiscount = lines.reduce((sum, l) => {
    const idx = order.items.findIndex((i) => i.sku === l.sku);
    const item = order.items[idx];
    return sum + Math.round((itemShares[idx] * l.qty) / item.qty);
  }, 0);

  return gross - refundDiscount;
}

/**
 * 주문 전 라인에 할인 몫을 배분한다. 몫 합은 discountTotal 과 정확히 같다.
 */
function allocateOrderDiscount(
  items: OrderItem[],
  discountTotal: number,
  orderItemsTotal: number,
): number[] {
  const lineAmounts = items.map((i) => i.unitPrice * i.qty);
  const shares = lineAmounts.map((amt) =>
    Math.round((discountTotal * amt) / orderItemsTotal),
  );

  const remainder =
    discountTotal - shares.reduce((sum, s) => sum + s, 0);
  if (remainder !== 0) {
    let maxIdx = 0;
    lineAmounts.forEach((amt, idx) => {
      if (amt > lineAmounts[maxIdx]) maxIdx = idx;
    });
    shares[maxIdx] += remainder;
  }
  return shares;
}
