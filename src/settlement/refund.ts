/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합 − 환불 할인 (정산 기준서 4.2)
 *
 * 1) order.discountTotal 을 주문 전체 라인 금액(단가×수량) 비율로 라인별 안분,
 *    원 단위 반올림(ROUND_HALF_UP, 정수 연산). (기존: 환불 합계 기준 절사)
 * 2) 끝전(안분 합 − discountTotal)은 금액이 가장 큰 라인에서 가감(동액이면 앞선 라인).
 * 3) 환불 할인 = 라인 할인 × 환불수량 / 주문수량.
 *    전량 환불이면 라인 할인 전액, 부분 수량이면 원 단위 반올림(HALF_UP).
 *    ※ 가정: 기준서에 부분 수량 처리 명시가 없어 HALF_UP 적용.
 * orderGross === 0 이면 할인 0.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const lineAmts = order.items.map((i) => i.unitPrice * i.qty);
  const orderGross = lineAmts.reduce((s, v) => s + v, 0);
  const d = order.discountTotal;

  // 라인별 할인 안분 (HALF_UP)
  const lineDisc =
    orderGross === 0
      ? lineAmts.map(() => 0)
      : lineAmts.map((a) => Math.floor((2 * d * a + orderGross) / (2 * orderGross)));

  // 끝전 보정: 가장 큰 라인(동액이면 앞선 라인)
  if (orderGross !== 0) {
    const diff = d - lineDisc.reduce((s, v) => s + v, 0);
    if (diff !== 0) {
      let maxIdx = 0;
      lineAmts.forEach((a, idx) => {
        if (a > lineAmts[maxIdx]) maxIdx = idx;
      });
      lineDisc[maxIdx] += diff;
    }
  }

  let refundGross = 0;
  let refundDiscount = 0;
  for (const l of lines) {
    const idx = order.items.findIndex((i) => i.sku === l.sku);
    const item = order.items[idx];
    refundGross += item.unitPrice * l.qty;
    if (item.qty === 0) continue;
    refundDiscount +=
      l.qty >= item.qty
        ? lineDisc[idx]
        : Math.floor((2 * lineDisc[idx] * l.qty + item.qty) / (2 * item.qty));
  }
  return refundGross - refundDiscount;
}
