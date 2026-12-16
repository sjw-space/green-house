# ADR-005: 경매 출하 품목의 진행 단계·수량·검토를 분리한다

- 상태: 채택 — P0~P4 구현 완료
- 작성일: 2026-12-14, Asia/Seoul
- 범위: `AuctionShipmentLot` 상태 모델, 결과 행 검수 상태, 검토 필요 판정, 상태 변경 API, 경매 관리·대시보드·대금 조회
- 진행: 단계별 전환(6절)을 마쳤다. 9절에 단계별 기록을 둔다.
- 관련 문서: [판매·경매·정산](../features/sales-auction-settlement.md), [Sales 소유권 결정](ADR-003-sales-document-information-architecture.md), [도메인 규칙](../api/DOMAIN_RULES.md)

출하 품목(lot)의 상태 하나에 진행 단계, 직전 경매 결과, 검토 필요 여부가 함께 들어 있다. 이 때문에 조회 조건이 상태 조합을 해석해야 하고, 해결한 검토 대상이 계속 남는다. 이 문서는 세 가지를 나누는 목표 모델과 전환 순서를 정한다. 반환·후속 결정의 업무 정책은 ADR-003을 그대로 따른다.

## 1. 현행 구조

### 상태 값

`AuctionLotStatus`는 다음 세 종류의 의미를 한 enum에 담는다. enum 상단의 TODO도 같은 문제를 적고 있다.

| 의미 | 값 |
|---|---|
| 진행 단계 | `WAITING`, `IN_PROGRESS`, `REAUCTION_WAITING`, `SHIPPED`, `CANCELLED` |
| 종결·결과 | `SOLD`, `PARTIALLY_SOLD`, `RETURNED`, `PARTIALLY_RETURNED`, `DISPOSED`, `FAILED` |
| 검토·정합성 | `RETURN_INFERRED`, `QUANTITY_MISMATCH`, `REVIEW_REQUIRED` |

결과 행(`AuctionResultLine`)에는 `AuctionInspectionStatus`가 따로 있다. 팩스 수집 결과(`CollectedAuctionResult`)는 다시 별도의 검토 상태를 계산한다. 검토 개념이 세 곳에 있다.

### 상태를 바꾸는 경로

| 경로 | 결과 상태 |
|---|---|
| `applyResult` (수동 결과 입력 `recordResult`와 수집 결과 확정이 공통으로 호출) | 우선순위: `QUANTITY_MISMATCH` → `RETURN_INFERRED` → `RETURNED` → `SOLD` → `PARTIALLY_SOLD` → `REAUCTION_WAITING` → `IN_PROGRESS` |
| 유찰 추정 생성·취소 (일일 작업, 타임라인 `유찰 취소`) | 변화 없음. 수량도 바꾸지 않는다 |
| 유찰 추정 확인 | 판매 없는 `WAITING`·`IN_PROGRESS` → `REAUCTION_WAITING` |
| `decideFollowUp` | 재경매·농장 반환: `PARTIALLY_SOLD` 또는 `REAUCTION_WAITING` 유지. 경매장 처리: `DISPOSED` |
| `recordActualArrival` / `cancelActualArrival` | `RETURNED`·`PARTIALLY_RETURNED` ↔ `PARTIALLY_SOLD`·`REAUCTION_WAITING` |
| `confirmReturn` (호환 경로) | `RETURNED` 또는 `PARTIALLY_RETURNED` |
| `PATCH /auction-lots/{id}/status` (`changeStatus`) | 임의 값. `DISPOSED`만 경매장 처리 결정을 요구 |

수동 결과 입력(`POST /auction-lots/{id}/results`)은 화면에서 잠시 비활성화했지만 API는 유지된다. 입력 항목에 반환 추정 여부가 있어서, 수동 입력만으로 lot 전체가 `RETURN_INFERRED`가 될 수 있다.

`SHIPPED`, `FAILED`, `REVIEW_REQUIRED`, `CANCELLED`는 수동 상태 변경 API로만 들어간다. 프론트의 `changeAuctionLotStatus`는 정의만 있고 화면에서 쓰지 않는다. 결과 행 검수 상태 중 `AUTO_MATCHED`, `CORRECTED_MATCH`, `MANUAL_REVIEW`, `MATCH_FAILED`, `SOURCE_ERROR`도 애플리케이션 코드가 쓰지 않고 API 입력이나 시드 데이터로만 들어간다. 상태 컬럼에는 DB CHECK 제약이 없다.

## 2. 문제

1. **검토가 해결되지 않는다.** 검토 필요는 조회 시점에 lot 상태와 결과 행 검수 상태로 계산한다. 해결 기록이 없어서, 반환을 확정해도 결과 행의 `RETURN_INFERRED`는 계속 검토 대상으로 잡혔다. 대시보드 작업에서 "반환 확정 lot의 반환 추정 행은 제외"하는 조건을 조회에 추가했다(`AuctionShipmentLotRepositoryImpl.reviewRequired`). 이 조건은 임시방편이다. 같은 판정이 `AuctionProceedsService`의 대금 확정 차단에도 따로 들어 있다.
2. **정상 진행이 검토로 분류된다.** lot의 `reviewStatuses()`에 `PARTIALLY_RETURNED`가 들어 있다. 부분 반환 뒤 잔량 도착을 기다리는 lot도 검토 필요로 집계된다.
3. **상태가 수량과 어긋날 수 있다.** 수동 상태 변경은 수량을 확인하지 않는다. 잔량이 있는 lot을 `SOLD`로 바꾸거나, 전량 판매된 lot을 `WAITING`으로 바꿀 수 있다.
4. **직전 결과가 단계를 덮는다.** `RETURN_INFERRED`는 결과 반영 우선순위가 높아서 판매·잔량과 관계없이 lot 전체를 반환 추정으로 표시한다. `IN_PROGRESS`는 판매도 유찰도 없는 결과일 때만 생겨 의미가 불분명하다.
5. **반환 수량이 추정과 확정을 섞는다.** `returnedQuantity`는 추정 반환과 실제 도착을 모두 담고, `returnConfirmedDate` 유무로만 구분한다. 후속 결정 시 추정분을 `inferredReturnQuantity`로 옮기는 보정이 `decideFollowUp` 안에 있다.
6. **화면이 상태 조합을 해석한다.** 프론트 `auctionDisplay.ts`가 상태별 색과 문구를 정하고, 경매 관리 필터(`waitingOnly`, `returnOnly`, `reviewOnly`)와 대시보드 집계가 같은 상태 목록을 각각 해석한다.

## 3. 결정

lot의 사실을 다음 세 가지로 나누어 저장하거나 계산한다.

### 3.1 수량 원장이 기준이다

lot의 수량 필드를 업무 사실의 기준으로 삼는다.

| 필드 | 의미 |
|---|---|
| `shippedQuantity` | 출하 수량 |
| `soldQuantity` | 낙찰 확정 수량 |
| `waitingQuantity` | 경매장에 남은 수량 (재경매 대기·반환 대기 포함) |
| `returnedQuantity` | 농장에 실제 도착한 수량. 추정을 담지 않는다 |
| `disposedQuantity` | 경매장 처리 수량 |
| `inferredReturnQuantity` | 과거 이관의 반환 추정 수량. 운영 흐름에서 늘리지 않는다 |

불변식 `sold + waiting + returned + disposed = shipped`는 Entity에서 검증하고, 전환 후 DB CHECK로도 막는다. 추정 반환은 `waitingQuantity`에 남기고 `inferredReturnQuantity`로 표시만 한다.

### 3.2 진행 단계는 수량과 후속 결정에서 계산한다

진행 단계(`stage`)는 저장된 자유 값이 아니라 수량 원장, 경매 결과 유무, 후속 결정에서 계산한다. 계산은 Entity 한 곳에 두고 저장하지 않는다. 조회 필터는 같은 조건을 쿼리로 쓰며 일치 여부를 테스트로 확인한다.

| 단계 | 조건 |
|---|---|
| `AWAITING_AUCTION` | 잔량 > 0, 결과 없음(확인하지 않은 유찰 추정은 결과가 아님), 후속 결정이 농장 반환 아님 |
| `REAUCTION_WAITING` | 잔량 > 0, 결과 있음, 후속 결정 없음 또는 재경매 |
| `RETURN_PENDING` | 잔량 > 0, 후속 결정이 농장 반환 |
| `CLOSED` | 잔량 0 |

`CANCELLED` 단계는 두지 않는다. 출하 전표 취소는 경매 이력이 없는 출하 품목을 삭제하고, 이력이 있으면 취소를 막는다. 운영 DB에 취소 상태의 출하 품목과 그 상태로의 이력이 없었다(2026-12 조회).

종결 결과(전량 낙찰, 일부 낙찰 후 반환, 경매장 처리 등)는 별도 상태 값으로 두지 않고 수량 구성으로 표시한다. `PARTIALLY_SOLD`, `PARTIALLY_RETURNED`도 단계에서 없앤다. 두 값은 "판매가 일부 있다", "반환이 일부 있다"는 수량 사실이며, 같은 lot이 두 사실을 함께 가질 수 있어 상태 하나로 표현할 수 없다. `IN_PROGRESS`, `SHIPPED`, `FAILED`도 없앤다.

화면은 단계 하나와 0이 아닌 수량을 함께 표시한다.

| 예 (출하 100) | 단계 | 표시 |
|---|---|---|
| 80 판매, 20 도착 | `CLOSED` | 종결 · 판매 80 · 반환 20 |
| 80 판매, 20 농장 반환 결정 후 미도착 | `RETURN_PENDING` | 반환 대기 · 판매 80 · 도착 대기 20 |
| 80 판매, 10 도착, 10 미도착 | `RETURN_PENDING` | 반환 대기 · 판매 80 · 반환 10 · 도착 대기 10 |
| 80 판매, 20 유찰 후 결정 전 | `REAUCTION_WAITING` | 재경매 대기 · 판매 80 · 잔량 20 |
| 80 판매, 20 경매장 처리 | `CLOSED` | 종결 · 판매 80 · 처리 20 |

목록에서는 수량 구성을 가로 막대로 함께 보여줄 수 있다. "일부 반환된 lot" 같은 조회가 필요하면 백엔드가 수량 조건 필터(예: 판매·반환 수량 > 0)를 제공한다. 프론트가 상태 목록으로 추론하지 않는다.

### 3.3 검토는 해결 기록이 있는 항목으로 둔다

검토 필요는 상태 값이 아니라 열린 검토 항목의 존재로 판정한다. lot에 딸린 검토 항목을 새로 둔다(이름 예: `AuctionLotReviewItem`).

| 필드 | 내용 |
|---|---|
| lot, 결과 행(선택) | 대상 |
| 유형 | `QUANTITY_MISMATCH`, `RESULT_INSPECTION`(결과 행 검수), `INFERRED_RETURN`(이관 반환 추정), `WINDOW_EXPIRED`(경매 기간 만료 반환 추정, 3.6) 등 |
| 상태 | `OPEN`, `RESOLVED`, `DISMISSED` |
| 해결 | 처리자, 시각, 사유, 해결 유형(실제 도착, 후속 결정, 수량 보정 등) |

- 결과 행의 `inspectionStatus`는 원본 판독·매칭 결과로 보존한다. 검토 열림 여부로 쓰지 않는다.
- 검토 항목은 생성한 유스케이스가 같은 트랜잭션에서 만든다. 해소하는 유스케이스(실제 도착, 후속 결정, 수량 보정, 매칭 정정)가 같은 트랜잭션에서 닫는다. 사람이 사유를 적고 직접 닫을 수도 있다.
- 경매 관리 `reviewOnly`, 대시보드 `reviewRequiredLotCount`, 대금 확정 차단은 모두 "열린 검토 항목 존재"라는 한 조건을 쓴다.
- 팩스 수집 결과의 검토는 수집 행 단위의 별도 업무로 유지한다. 수집 결과를 lot에 확정할 때 남은 문제만 lot 검토 항목으로 옮긴다.

### 3.4 수동 상태 변경을 업무 명령으로 바꾼다

`PATCH /auction-lots/{id}/status`는 단계와 수량을 어긋나게 만들 수 있으므로 없앤다. 필요한 경우는 각각 명령으로 제공한다.

- 출하 취소: 출하 전표 취소 경로를 따른다.
- 수량 불일치 해소: 수량 보정 또는 결과 정정 명령이 검토 항목을 닫는다.
- 검토 종료: 사유를 받아 검토 항목만 닫는다. 수량과 단계는 바꾸지 않는다.

### 3.5 응답 계약

lot 응답은 `stage`, 수량 원장, 열린 검토 항목 목록, `availableActions`를 제공한다. 화면의 색과 문구는 `stage`와 검토 여부로 정하며, 상태 조합으로 업무 가능 여부를 추론하지 않는다. 전환 기간에는 기존 `currentStatus`를 deprecated로 함께 내려준다.

### 3.6 경매 기간 만료 반환 추정

출하일 기준 경매 기간이 끝났는데 잔량이 남아 있으면 반환 추정으로 본다. ADR-003의 "반복 누락의 추정 기준은 상세 설계" 항목을 이 규칙으로 구체화한다. 출하 품목은 식물이라 경매장에 한 달 넘게 보관하기 어렵다. 기간은 늘리지 않는다.

- **경매 기간:** 팩스 결과 매칭과 같은 창을 쓴다. 출하일 다음 날부터 같은 경매장의 첫 `maxRounds`개 경매일(매칭 규칙 설정, 현재 6), 단 출하 후 30일(`AuctionLotMatcher.MAX_SHIPMENT_AGE_DAYS`) 이내다. 둘 중 먼저 오는 날에 끝난다. 경매일은 결과지 경매일과 aT 개최 확인일을 날짜 기준으로 합친 값이다. 일일 유찰 추정 작업도 이미 같은 창을 쓰므로, 기간이 끝난 lot은 자동 매칭·유찰 추정 대상에서 빠진다.
- **기준점:** 출하일로 고정한다. 부분 판매나 재경매 결정으로 기간을 다시 세지 않는다.
- **조건:** 기간이 끝났고, 잔량이 있고, 후속 결정이 농장 반환·경매장 처리가 아니다. 재경매 결정은 이 조건을 해소하지 않는다. 기간 전에 재경매로 결정했어도 기간이 끝나면 검토를 연다.
- **기록:** `WINDOW_EXPIRED` 검토 항목을 연다. 수량과 단계는 바꾸지 않는다. 잔량은 `waitingQuantity`에 남는다. 화면은 단계와 함께 "반환 추정(경매 기간 만료)"을 표시한다. 판정에 쓴 규칙 버전과 기간 종료일을 항목에 남긴다.
- **해결:** 농장 반환·경매장 처리 결정, 또는 수동 결과 입력으로 잔량이 0이 되면 자동으로 닫는다. 사람이 사유를 적고 닫을 수도 있다. 닫힌 뒤 다시 열지 않는다. 기간은 한 번만 끝나기 때문이다.
- **실행 위치:** 기간 계산은 매칭 엔진과 같은 메서드 하나로 한다. 일일 작업이 기간이 끝난 lot을 찾아 lot 잠금 안에서 판정한다. 같은 lot에 열린 `WINDOW_EXPIRED`는 하나만 둔다(DB 부분 UNIQUE).
- **aT 개최 기록이 없는 경매장:** 결과가 있는 날만 경매일로 세므로 회차가 덜 차고, 대부분 30일 상한에서 기간이 끝난다.

연속 유찰 횟수 기준은 쓰지 않는다. 운영 자료에서 4회 연속 유찰 뒤 판매된 lot이 있었고, 기록 회차가 빠진 lot은 연속 횟수로 잡을 수 없었다.

운영 자료 근거(2026-12 조회): 판매 결과 694건은 모두 출하 후 5회차·16일 이내였고 기간 밖 판매는 없었다. 과거 반환 추정 38건 중 33건은 기간 안(출하 후 3~15일)에 사람이 지정했다. 현재 잔량 lot 2건 중 1건은 기간이 끝난 뒤 5개월간 기록이 없었다.

수량을 옮기지 않으므로, 기존처럼 반환 추정이 `returnedQuantity`를 바꿔 이후 유찰 추정·수량 보정이 막히는 문제가 생기지 않는다. 기존 `inferredReturnQuantity`는 과거 이관 값으로만 남긴다.

### 3.7 수동 결과 입력

수동 결과 입력과 수집 결과 확정은 같은 lot 명령(결과 반영)을 쓴다. 차이는 근거(입력자·수집 행)뿐이며 단계 계산, 수량 검증, 검토 항목 생성 규칙은 같다.

- 수동 입력의 반환 추정 선택은 수량을 반환으로 옮기지 않는다. 대신 `INFERRED_RETURN` 검토 항목(사유: 수동 입력)을 연다.
- 수동 입력은 지금처럼 같은 경매일의 수집 결과와 중복될 수 없고, 농장 반환·경매장 처리 결정 뒤에는 막는다.
- 화면 재활성화는 이 ADR과 별개로 판단한다. API 계약은 P2에서 반환 추정 입력 의미를 위 규칙으로 바꾼다.

## 4. 전이

| 명령 | 수량 변화 | 단계 결과 | 검토 항목 |
|---|---|---|---|
| 출하 완료 | 출하 = 잔량 | `AWAITING_AUCTION` | — |
| 결과 반영(낙찰, 수동·수집 공통) | 잔량 → 판매 | 잔량 0이면 `CLOSED`, 아니면 `REAUCTION_WAITING` | 합계 초과 시 거절. 기존 데이터 불일치는 `QUANTITY_MISMATCH` 생성 |
| 결과 반영(유찰), 유찰 추정 확인 | 변화 없음 | `REAUCTION_WAITING` | — |
| 유찰 추정 생성·취소 | 변화 없음 | 변화 없음 | — |
| 경매 기간 만료 (일일 작업) | 변화 없음 | 변화 없음 | 잔량이 있고 농장 반환·경매장 처리 결정이 없으면 `WINDOW_EXPIRED` 생성 |
| 수동 입력의 반환 추정 | 변화 없음 | 결과 행이 생기므로 `REAUCTION_WAITING` | 반환 추정 검토 항목 생성 |
| 결과 행 검수 필요로 확정 | 해당 결과 반영 | 수량 기준 | `RESULT_INSPECTION` 생성 |
| 후속 결정: 재경매 | 변화 없음 | `REAUCTION_WAITING` | `INFERRED_RETURN` 해결. `WINDOW_EXPIRED`는 유지 |
| 후속 결정: 농장 반환 | 변화 없음 | `RETURN_PENDING` | `INFERRED_RETURN`·`WINDOW_EXPIRED` 해결 |
| 후속 결정: 경매장 처리 | 잔량 → 처리 | `CLOSED` | `INFERRED_RETURN`·`WINDOW_EXPIRED` 해결 |
| 실제 도착 | 잔량 → 반환 | 잔량 0이면 `CLOSED`, 아니면 `RETURN_PENDING` | `INFERRED_RETURN` 해결 |
| 실제 도착 취소 | 반환 → 잔량 | `RETURN_PENDING` | 해결 기록은 유지 |
| 수량 보정(시도 전) | 출하·잔량 | 수량 기준 | `QUANTITY_MISMATCH` 해결 |
| 검토 종료 | 변화 없음 | 변화 없음 | 해당 항목 `DISMISSED` |
| 출하 전표 취소 | — | 출하 품목 삭제 (경매 이력이 없을 때만) | 항목도 함께 삭제 |

`confirmReturn` 호환 경로는 실제 도착 명령으로 위임하거나 전환 완료 후 없앤다.

## 5. 기존 데이터 이관

운영 DB에서 먼저 분포를 확인한 뒤 backfill 규칙을 확정한다. 개발 DB(시드 데이터)에서 확인한 이상 사례는 다음과 같다.

- `RETURNED` lot에 `return_confirmed_date`가 비어 있다. 시드 도구가 반환 확인 사유로 상태만 바꿨다.
- 이 lot들의 결과 행에 `RETURN_INFERRED` 검수 상태가 남아 있다.

이관 규칙 초안:

1. **수량 정리:** `returnConfirmedDate`가 없는 `returnedQuantity`는 lot 상태가 반환 완료 계열이면 확정 반환으로 보고, 확정일은 마지막 반환 상태 이력의 날짜로 채운다. 그 외에는 `inferredReturnQuantity`로 옮기고 잔량에 더한다. 불변식이 깨지는 lot은 자동 보정하지 않고 `QUANTITY_MISMATCH` 검토 항목으로 남긴다.
2. **단계 계산:** 정리된 수량과 후속 결정으로 `stage`를 채운다. 기존 `currentStatus`와 다른 lot은 목록으로 남겨 검토한다.
3. **검토 항목 생성:**
   - 검토 계열 검수 상태의 결과 행은 `RESULT_INSPECTION` 항목으로 만든다. lot이 반환 확정이면 `RESOLVED`(사유: 이관 시 반환 확정 확인)로 만든다.
   - `REVIEW_REQUIRED`, `QUANTITY_MISMATCH`, `RETURN_INFERRED` lot은 해당 유형의 `OPEN` 항목으로 만든다.
   - `PARTIALLY_RETURNED`는 검토 항목을 만들지 않는다.
4. 상태 이력(`AuctionLotStatusHistory`)과 Receipt 스냅샷은 수정하지 않는다. 과거 이력은 기존 상태 값을 그대로 보존한다.
5. Flyway migration은 PostgreSQL Testcontainers로 검증하고, 운영 백업 복원본에서 이관 전후 건수를 비교한다.

## 6. 단계별 전환

| 단계 | 내용 | 완료 기준 |
|---|---|---|
| P0 | 운영 DB 상태·검수 상태·수량 불변식 분포 조회. 수동 상태 변경 API 사용 이력 확인 | 이관 규칙 확정 |
| P1 | 검토 항목 테이블·Entity, 생성·해결 유스케이스, backfill. `reviewOnly`·대시보드·대금 차단을 열린 항목 조건으로 전환 | 대시보드 작업의 임시 조건 제거, 기존 필터 테스트 통과 |
| P1b | 경매 기간 만료 반환 추정(3.6): 매칭 창 계산 공유, 일일 판정 작업, 경매 관리 표시 | 6회·30일 경계, aT 기록 없는 경매장, 재경매 결정 후 만료, 늦은 수동 판매 자동 해결 테스트 |
| P2 | `stage` 계산, 수동 입력의 반환 추정 의미 변경(3.7), 응답에 `stage`·열린 검토 항목·`availableActions` 추가, OpenAPI·TS 갱신 | `waitingOnly`·`returnOnly`가 `stage`를 사용 |
| P3 | 프론트 표시·필터를 `stage`로 전환, `auctionDisplay.ts`의 상태 조합 해석 제거 | 화면이 `currentStatus`를 읽지 않음 |
| P4 | 수동 상태 변경 API 제거, `returnedQuantity`에서 추정 분리 완료, 불변식 DB CHECK 추가, `currentStatus`·미사용 enum 값 제거 | API 변경 공지, `workE2eTest` 통과 |

각 단계는 별도 PR로 진행한다. P1과 P4는 DB 경계를 바꾸므로 `workE2eTest`를 실행한다.

## 7. 범위 밖

- 팩스 결과 매칭 규칙과 수집 결과 검토 화면 (`aution-result-matching.md`)
- 경매 대금·입금·정산 모델. 대금 확정 차단 조건만 P1에서 바꾼다.
- 반환·후속 결정 업무 정책. ADR-003을 따른다.
- 결과 확정 이후 보상·보정 이벤트. 수량 보정은 지금처럼 경매 시도 전에만 허용한다.
- 공통 Workflow Engine이나 판매 경로 전체를 포괄하는 단일 상태 enum. ADR-003의 결정대로 도입하지 않는다.

## 8. 결과

- 장점: 검토가 해결되면 목록·대시보드·대금 차단에서 함께 빠진다. 단계가 수량과 어긋나지 않는다. 화면이 상태 조합을 해석하지 않는다.
- 비용: 검토 항목 테이블과 이관, 응답 계약 변경, 프론트 전환이 필요하다. 전환 기간에는 `currentStatus`와 `stage`를 함께 유지한다.
- 위험: 운영 데이터의 상태·수량 불일치가 시드보다 다양할 수 있다. P0 조회 결과로 이관 규칙을 다시 확인한다.

## 9. 진행 기록

- **P0 (2026-12 운영 DB 조회):** 출하 품목의 상태는 판매 완료·반환 완료·부분 판매·대기 네 가지만 있었고, 수량 불변식을 어긴 출하 품목은 없었다. 검토 계열 결과 행은 반환 추정 행뿐이었으며 모두 반환 완료 출하 품목에 있었다. 후속 결정 기록은 없었다. 그래서 5절 3항의 검토 항목 이관만 P1에서 수행하고, 수량 정리(5절 1항)는 P4로 미룬다.
- **P1:** V56에서 `auction_lot_review_items`를 만들고 기존 상태를 항목으로 옮겼다. 항목은 출하 품목 aggregate가 열고 닫는다. `reviewOnly`·요약·대시보드는 열린 항목 EXISTS 한 조건을 쓰며, 반환 확정 출하 품목의 반환 추정 행을 빼던 임시 조건을 없앴다. 대금 연결 확인은 결과 행에 연결된 열린 항목, 또는 출하 품목의 열린 수량 불일치·수동 검토 항목으로 막는다. 기간 만료처럼 잔량에 대한 항목은 판매된 몫의 대금을 막지 않는다. 해결한 업무 기록의 ID는 읽는 곳이 없어 저장하지 않고 해결 유형과 시각만 남긴다. 수동 상태 변경 API는 검토 계열 상태를 거절하고 검토 항목을 건드리지 않는다(운영 사용 이력 없음). 사람이 닫는 API와 응답의 검토 표시는 P2에서 다룬다.
- **P1b:** 경매 기간 계산(`AuctionRoundWindow`)을 결과 매칭, 유찰 추정의 출하일 범위, 기간 만료 판정이 공유한다. 경매일은 결과지 경매일과 aT 개최일을 날짜 기준으로 합치며, 세 기능 모두 같은 조회(`AuctionRoundWindowReader`)로 읽는다. 기간 만료 판정은 일일 유찰 추정 작업 뒤에 실행하며 같은 작업 지표로 집계한다. 화면의 "반환 추정(경매 기간 만료)" 문구는 P2·P3의 응답 계약과 함께 추가한다.
- **P2:** `stage`는 저장하지 않고 Entity가 계산하며, `stage`·`waitingOnly`·`returnOnly` 조회와 대시보드 대기 수량·반환 대기 건수는 같은 조건의 쿼리를 쓴다. 운영 DB에 취소 상태 출하 품목이 없어 `CANCELLED` 단계를 두지 않고, 수동 상태 변경 API는 `CANCELLED`를 거절한다. 응답에 `stage`·`openReviews`·`availableActions`를 추가하고 `currentStatus`와 `status` 조회 조건은 deprecated로 남긴다. 검토 종료는 항목 상태만 바꾸므로 재전송이 이미 닫힌 항목으로 거절되어 요청 키·receipt를 두지 않는다. 처리자·시각·사유는 항목이 기록한다. 수동 입력의 반환 추정은 수량을 옮기지 않는다. 잔량을 모두 판 결과는 반환 추정 항목도 닫는다.
- **P3:** 경매 관리 목록·상세, 경매 전표 상세, 결과 대사 화면이 `stage`를 표시하고 `currentStatus`를 읽지 않는다. 단계 계산은 `AuctionLotStage.of`로 모아 출하 품목 Entity, 전표 요약, 대사 화면이 같은 규칙을 쓴다. 목록의 검수 열은 열린 검토 수로 바꾸고, 상세에서 검토 종료와 수량 보정은 `availableActions`로 연다. 경매 기간 만료 검토는 "반환 추정(경매 기간 만료)"으로 표시한다. 상태 필터는 단계 필터로 바꾸고 이전 `?status=` 주소는 무시한다. 쓰지 않던 수동 상태 변경 호출 코드는 지웠다(API 제거는 P4).
- **P4 (2026-12 운영 DB 조회 후):** 확정일 없는 반환 38건은 모두 반환 완료 상태였고 과거 판매 관리 화면의 반환 확인 이력이 있었다. 수량 불일치·추정 반환·후속 결정·`confirm-return`·수동 상태 변경 사용 이력은 없었다. V57은 반환 완료 계열의 확정일 없는 반환에 마지막 반환 이력의 농장 날짜를 채우고, 나머지는 대기 수량과 `inferredReturnQuantity`로 옮긴 뒤 수량 원장 CHECK를 추가한다. 불일치가 있으면 자동 보정 없이 중단한다. 수동 상태 변경 API, `confirm-return`, 응답의 `currentStatus`·`returnConfirmableQuantity`·출하 품목 단위 `inspectionStatus`·`quantityAdjustmentAllowed`, `status` 조회 조건을 제거했다. 후속 결정·실제 도착 가능 여부는 상태 대신 수량·결과 유무·후속 결정으로 판단한다. 결과가 잔량을 넘으면 수량 불일치를 기록하는 대신 거절한다. 상태 이력은 수량이 바뀔 때만 남기며 새 행에는 상태 값이 없다. `AuctionLotStatus`는 과거 이력을 읽는 용도로 값을 모두 남긴다. 기존 receipt 응답은 제거된 필드를 무시하고 재전송한다. 롤링 배포 중 이전 pod가 쓸 수 있도록 `current_status`는 nullable로만 바꾸고, 삭제는 다음 릴리스(V58)에서 한다.
- **P4 후속 (V58):** `v2026.12.15`로 V57이 운영에 반영된 뒤 `auction_shipment_lots.current_status`를 삭제했다. 상태 이력의 상태 값과 `AuctionLotStatus`는 과거 이력을 읽기 위해 남긴다.
