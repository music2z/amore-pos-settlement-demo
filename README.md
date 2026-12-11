# amore-pos-settlement-demo

> **AI 운영 에이전트 데모용 가짜 저장소입니다.**
> 실제 아모레퍼시픽 코드가 아닙니다. 실제 POS·정산 시스템과 관계없습니다.
> **버그는 의도된 것입니다.** 데모에서 에이전트가 찾아 고치도록 일부러 넣었습니다.

## 무엇인가

작은 가짜 POS 정산 모듈입니다. TypeScript + Vitest + pnpm.

| 모듈 | 하는 일 |
| --- | --- |
| `src/settlement/refund.ts` | 환불 금액 계산 (`calcRefundAmount`) |
| `src/settlement/refund-service.ts` | 환불 서비스 (`RefundService.partial()`) |
| `src/settlement/coupon.ts` | 쿠폰 할인 (예: `CPN-WINTER10` 10%) |
| `src/settlement/membership-discount.ts` | 멤버십 등급 할인 |
| `src/settlement/order.ts` | 할인 적용해 주문 만들기 |
| `src/settlement/van-fee.ts` | VAN 건당 수수료 |
| `src/settlement/daily-close.ts` | 매장 일마감 집계 |
| `src/settlement/reconcile.ts` | POS ↔ 본사 정산(SETL) 대사 |

## 의도된 버그

`calcRefundAmount()`는 부분환불 때 단가 × 수량만 돌려줍니다.
주문 할인(`discountTotal`)을 환불 라인에 안분하지 않습니다.
그래서 할인 주문을 부분환불하면 할인분만큼 환불이 과다 계산됩니다.

재현 테스트 1개가 `main`에서 실패합니다.

```
× calcRefundAmount > 쿠폰 할인 주문의 부분환불은 할인 안분액을 뺀다
AssertionError: expected 24000 to be 21600
```

## 실행

```sh
pnpm install
pnpm test       # 재현 테스트 1개 실패가 정상
pnpm typecheck
```

## 데이터

매장 코드(`ST-1042` 등), 주문·거래 번호, SKU, 금액은 모두 지어낸 값입니다.
실존 인물이나 실제 고객 데이터는 없습니다.
