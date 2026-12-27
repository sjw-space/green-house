# 알림 기반 계획

- 기준일: 2026-12-21
- 기준 코드: `develop`, `cacee8df`
- 상태: 1·2·4단계(Web Push)와 대상·종류 등록(5절) 구현. 3·5·6단계는 계획.
- 작업 브랜치: `feature/notification-foundation`(1단계), `feature/web-push`(4단계)
- 관련: [로드맵 알림](../08-roadmap.md#알림), [판매·경매·정산](sales-auction-settlement.md#알림-발행), [아키텍처](../04-architecture.md#notification)

## 1. 목적

자동 처리는 늘고 사람은 확인만 하는 흐름이 늘어난다. 팩스 결과 수집, 유찰 추정, 경매 기간 만료가 이미 예약 작업으로 돈다. 앞으로 자동 매칭의 예약 실행, 전표 자동 스캔, AI 에이전트의 질문이 더해진다. 알림은 이 흐름에서 사람에게 빠르게 확인을 요청하는 공통 경로다.

1단계에서는 특정 업무에 묶이지 않는 알림 기반을 만들고, 기존 예약 작업을 첫 생산자로 연결했다. 이후 생산자와 전달 채널은 1단계의 테이블과 계약을 바꾸지 않고 추가한다.

## 2. 사건의 정의

> 사건(알림)은 이미 커밋된 업무 사실 가운데, 받는 사람이 알지 못한 채 일어났고 확인하거나 판단할 수 있는 것을 알리는 기록이다. 같은 묶음 기준의 사실은 하나로 합친다. 사건은 업무 상태의 원본이 아니라 원본을 가리킨다.

사건이 되려면 세 조건을 모두 충족해야 한다.

1. 커밋된 사실이다. 진행 중이거나 예정된 일은 사건이 아니다.
2. 받는 사람 모르게 일어났다. 예약 작업, 수집, 자동 판정, AI, 장치가 만든 일이다. 본인이 화면에서 직접 한 일은 알리지 않는다.
3. 확인하거나 판단할 대상이 있다. 열어 볼 화면이나 처리할 항목이 있다.

| 사건이 아닌 기록 | 이유 | 위치 |
|---|---|---|
| 상태 변경 원장 | 완전한 이력 | Mutation ledger, 업무 이력 테이블 |
| 감사 기록 | 누가 무엇을 바꿨는지의 증거 | `audit` |
| 진행 상황 | 일시적이고 요청자만 봄 | AI 전표 SSE |
| 시스템 장애 | 운영자용 | Prometheus·Alertmanager·Slack (home-infra) |
| 지금 처리할 일의 건수 | 현재 상태 | 대시보드 `attention` |
| 모듈 간 연동 신호 | 시스템끼리의 계약 | port·adapter |

### 확인 필요(attention)와의 관계

- attention은 지금 처리할 일의 현재 상태이고, 처리하면 사라진다.
- 사건은 특정 시점에 일어난 일의 기록이고, 읽음만 바뀐다.
- 알림을 누르면 사건 당시 값이 아니라 대상 화면의 현재 상태를 연다. 이미 처리된 일이면 화면이 그 사실을 보여 준다.
- 헤더 배지는 안 읽은 알림 수만 표시한다. attention을 배지에 더하면 처리 전까지 배지가 항상 켜져 새 사건 신호가 묻히기 때문이다. 알림 패널 하단에서 대시보드로 이동한다.

### 난 묶음 Mutation Engine과의 관계

- Mutation ledger는 난 묶음 상태 변경의 불변 원장이고 영구 보존된다. 사건은 사람에게 보내는 신호이고 보존 기간이 지나면 삭제된다.
- 엔진은 알림을 발행하지 않는다. 엔진은 상태 전환 메커니즘이라 변경의 업무 의미를 모른다. 업무 의미를 아는 상위 유스케이스(Work 실행, 출하, 이후의 자동 판정)가 엔진 호출과 같은 트랜잭션에서 발행한다.
- 사건으로 상태를 복원하거나 재생하지 않는다. 상태 이력은 ledger, 현재 상태는 `orchid_groups`가 원본이다.
- 사람이 직접 기록한 상태 변경은 알리지 않는다. 상태 이상·주의는 이미 attention이 보여 준다.
- 당시 상태를 보여 줘야 하면 대상 식별자와 함께 `revision`을 속성에 담아 ledger 화면으로 연결할 수 있다. 1단계 범위는 아니다.

## 3. 1단계 구현

### 3.1 모듈 경계

- 새 최상위 모듈 `notification`(`api`, `application`, `domain`, `repository`, `controller`, `dto`). `common`에만 의존한다.
- 생산자는 `notification.api`의 `NotificationPublisher`와 값 타입만 쓴다. 모듈 경계 검사의 승인 목록(`module-application-contracts.tsv`)에 사용 계약을 기록한다.
- `notification`은 업무 모듈을 참조하지 않는다. 대상은 종류 코드와 소유 모듈의 식별자 문자열로 가리킨다.

### 3.2 생산자 계약

```java
publisher.publish(new NotificationDraft(
    type,        // 사건 유형. 중요도와 받는 역할을 유형이 정한다.
    source,      // 생산자 구분(SYSTEM_JOB, USER_ACTION, AI_AGENT, DEVICE)과 이름
    subject,     // 대상 종류 코드 + 식별자. 목록 화면을 가리키면 null
    groupKey,    // 묶음 기준. 업무일·경매일 같은 날짜를 넣어 한 알림이 끝없이 커지지 않게 한다.
    counts,      // 합산할 건수
    attributes)) // 화면이 쓸 식별 값(ID, 날짜, 발행 시점 이름). 화면 문구는 넣지 않는다.
```

- 1단계 당시 형태다. 현재 형태는 [5.2](#52-종류-등록)·[5.4](#54-대상-기록)를 따른다(등록된 종류 정의, 묶음 범위, 대상 목록).
- `publish`는 호출자의 트랜잭션에 참여(`MANDATORY`)한다. 업무가 롤백되면 알림도 남지 않고, 트랜잭션 밖 호출은 실패한다.
- 같은 `groupKey`가 다른 유형에 쓰이면 거절한다.

### 3.3 묶음과 읽음

- 같은 `groupKey`가 다시 들어오면 counts를 더하고 발생 횟수(`occurrence_count`)와 마지막 발생 시각을 올린다. 한 번만 알릴 사건은 사건마다 다른 키를 쓴다. 같은 사실을 반복 발행하는 생산자는 처음만 발행하도록 스스로 막는다.

- 행은 `INSERT … ON CONFLICT DO NOTHING`으로 만든 뒤 행 잠금(`SELECT … FOR UPDATE`)을 잡고 채우거나 병합한다. 같은 키의 동시 발행도 건수를 잃지 않는다. H2 테스트와 PostgreSQL에서 같은 SQL이 동작한다.
- 받는 대상은 사건 유형이 정한 계정 역할로 저장한다(`recipient_role`). 계정이 메모리 설정이라 사용자 목록을 고정 저장하지 않는다. 새 계정은 보존 기간 안의 기존 알림을 본다.
- 읽음은 사용자별로 읽은 발생 횟수(`read_occurrence`)를 기록한다. 발생 횟수가 더 크면 안 읽음이다. 읽기 처리는 그 시점에 커밋된 발생 횟수를 기록하므로, 읽기 직전에 시작해 나중에 커밋된 병합도 다시 안 읽음이 된다.
- 모두 읽음은 요청의 `upToId`(summary의 최신 ID)까지만 처리해 목록을 본 뒤 생긴 알림을 남긴다.
- 보충(`supplement`)은 같은 발생에 대해 나중에 알게 된 건수를 더한다. 발생 횟수·마지막 발생 시각·읽음을 바꾸지 않고 푸시를 다시 넣지 않는다. 아직 보내지 않은 푸시는 보낼 때의 건수를 보인다. 같은 묶음 알림이 없으면 아무것도 하지 않는다. `publish`와 같이 호출자 트랜잭션에 참여한다.

### 3.4 저장 구조 (V64)

- `notification_events`: 유형, 중요도, 받는 역할, 생산자, 대상, `group_key`(UNIQUE), counts·attributes(jsonb object), 발생 횟수(1 이상), 최초·마지막 발생 시각(UTC). 대상 종류와 식별자는 함께 있거나 함께 없다(CHECK).
- `notification_reads`: (알림, 사용자) PK, 읽은 발생 횟수, 읽은 시각. 알림 삭제 시 함께 삭제(CASCADE).
- 인덱스: 역할별 최신순 목록, 보존 기간 정리용 마지막 발생 시각.
- 4단계의 전달 기록과 푸시 구독은 V65 별도 테이블로 추가했다([4단계](#4-4단계-web-push-구현)).

### 3.5 API

| API | 설명 |
|---|---|
| `GET /api/notifications?page&size&unreadOnly` | 로그인 사용자의 알림. 마지막 발생순이라 병합된 알림은 다시 위로 온다. 크기 1~100. |
| `GET /api/notifications/summary` | 안 읽은 수와 최신 알림 ID |
| `POST /api/notifications/{id}/read` | 읽음 처리. 반복 요청은 변화 없이 성공한다. 받는 역할이 아니면 404. |
| `POST /api/notifications/read-all` | `{ "upToId": … }` 이하를 읽음 처리하고 summary를 반환한다. |

인증이 꺼진 개발·테스트 요청은 알림을 보지 않는다. 데모는 기존 요청 제한을 따른다.

### 3.6 첫 생산자

| 유형 | 생산 지점 | 묶음 | 대상 | 받는 역할 | 중요도 |
|---|---|---|---|---|---|
| `AUCTION_RESULT_ARRIVED` | 팩스 결과 저장에서 새 결과 행이 생겼을 때. 예약 자동 매칭이 연결(`matched`)·새 검토 필요(`review`) 건수를 보충한다 | 경매장·경매일 | `AUCTION_RESULT_DAY` | ADMIN | INFO |
| `AUCTION_ROUND_FAILURE_INFERRED` | 회차별 유찰 추정 기록 | 업무일 | 없음 | ADMIN | WARNING |
| `AUCTION_WINDOW_EXPIRED` | 경매 기간 만료 검토 항목 생성 | 업무일 | 없음 | ADMIN | WARNING |

- 팩스 수집은 30초마다 문서를 다시 훑는다. 결과 저장이 새 결과 행 여부를 반환하게 바꾸고 새 행만 센다. 같은 판본의 재조회, 기존 결과의 새 판본, 기존 결과로 합쳐진 행은 세지 않는다.
- 경매 결과 도착에는 첫 발행 시점의 경매장 이름을 속성으로 남겨 목록이 거래처를 다시 조회하지 않게 한다.
- 경매장을 알 수 없는 팩스 보류는 알림으로 보내지 않는다(V67에서 기존 알림 삭제). 쓰는 경매장이 적어 사용자가 직접 확인하며, 수집 작업이 문서마다 한 번 경고 로그를 남긴다.
- 경매 발행은 `sales.auction`의 `AuctionNotifications`가 묶음 키와 대상 코드를 한곳에서 정한다.

### 3.7 보존 기간

`NotificationRetentionJob`이 매일 04:30(KST) 마지막 발생 후 90일이 지난 알림과 읽음 기록을 한 트랜잭션에서 삭제한다. 하루 수십 건 규모라 나눠 지우지 않는다. 실행 결과는 `ScheduledTaskMetrics`(`task=notification-retention`)로 기록한다. 알림은 업무 이력이 아니며 사실은 각 소유 모듈이 보존한다.

### 3.8 프론트

- `features/notifications`: 타입, API, React Query 훅, 표시 순수 함수, 이동 경로, 벨 UI.
- 벨은 `PageHeader`의 `actions`에 두어 모든 화면 크기에서 보인다. 데모에서는 표시하지 않는다. 받는 대상 판정은 서버가 하므로 역할로 벨을 숨기지 않는다.
- summary는 60초마다, 창에 포커스가 돌아올 때, 그리고 서비스워커가 푸시를 받았을 때 조회한다. 패널을 열면 최근 10건을 조회한다. 3단계 SSE가 생기면 신호로 무효화하는 방식으로 바꾼다.
- 유형별 문구·이동 경로는 순수 함수(`notificationView`)로 두고 단위 테스트한다. 모르는 유형은 일반 문구로 표시하고 이동하지 않는다.
- 이동 경로: 경매 결과 도착 → 경매 결과(경매장·경매일), 유찰 추정 → 경매 관리 대기, 기간 만료 → 경매 관리 검토 필요.

### 3.9 검증

| 범위 | 검증 |
|---|---|
| 트랜잭션 | 트랜잭션 밖 발행 거부, 업무 롤백 시 알림 없음 (H2 통합) |
| 묶음 | 합산·다시 안 읽음, 유형 충돌 거절 (H2 통합) |
| 동시성 | 같은 키 8개 동시 발행 → 1행, 건수 8 (PostgreSQL E2E) |
| 제약 | 발생 횟수·대상 짝·읽음 횟수 CHECK, CASCADE (PostgreSQL E2E) |
| 생산자 | 같은 팩스 재수집 시 건수 불변, 새 문서만 합산, 경매장 이름, 유찰 추정 알림 (PostgreSQL E2E) |
| 읽음 | 사용자별 읽음, 역할 외 404, `upToId` 경계, 병합 후 다시 안 읽음 (H2 통합) |
| 보존 기간 | 기간 경계와 읽음 행 삭제 (H2 통합) |
| 데모 | 비식별화 허용 목록·제외 테이블 (실제 PostgreSQL 비식별화 테스트) |
| 프론트 | 표시 순수 함수 단위 테스트, `npm run check` |

## 4. 4단계 Web Push 구현

알림이 생기면 구독한 기기로 Web Push를 보낸다. 알림함이 원본이고 푸시는 알림을 가리키는 신호다. 푸시가 늦거나 빠져도 벨과 알림함에서 확인할 수 있다.

### 4.1 구조

- 발행과 같은 트랜잭션에서 받는 역할의 구독마다 전달 행(`push_deliveries`)을 만든다(outbox). 업무가 롤백되면 전달도 없다.
- 같은 알림·구독에는 대기 전달이 하나만 있다. 병합으로 다시 발행돼도 대기 중이면 새로 만들지 않는다(PostgreSQL 부분 UNIQUE + 알림 행 잠금 안의 `NOT EXISTS`).
- `PushDeliveryJob`이 10초마다 만기 전달을 최대 50건씩, 한 번에 10묶음까지 보낸다. 보낼 때는 트랜잭션을 열지 않고 결과만 별도 트랜잭션으로 기록한다. 보낸 뒤 기록 전에 죽으면 다시 보낸다(최소 한 번). 같은 알림의 푸시는 `topic`으로 기기에서 하나로 합쳐진다.
- 외부 호출은 `application/port/out/PushGateway`와 `integration/WebPushGateway`로 분리한다. 암호화(RFC 8291 aes128gcm)와 VAPID(RFC 8292 ES256)는 JDK로 구현하고 RFC 시험 벡터로 검증한다.
- 구독 주소는 https이고 알려진 푸시 서비스 호스트(FCM, Apple, Mozilla, Windows)일 때만 받는다.

### 4.2 전달 규칙

| 항목 | 규칙 |
|---|---|
| 대상 | 알림의 받는 역할과 구독 계정의 역할이 같은 구독. 계정이 끈 유형은 보내지 않는다(`SKIPPED`) |
| 야간 | 22:00~07:00(농장 시간)에 생긴 전달은 07:00에 보낸다(`PUSH_QUIET_START`·`PUSH_QUIET_END`) |
| 이미 읽음 | 보낼 시점에 구독 계정이 그 발생 횟수까지 읽었으면 보내지 않는다(`SKIPPED`) |
| 계정 변경 | 보낼 시점에 구독 계정이 없어졌거나 그 역할이 아니면 구독을 지운다(`AccountDirectory` port). 프로필을 쓰면 프로필이 설정에서 빠졌을 때 지운다. 남은 계정은 다음에 앱을 열 때 현재 역할로 다시 구독된다 |
| 긴급도 | `INFO`는 normal, 그 외 high. TTL 1일 |
| 재시도 | 429·5xx·네트워크 오류는 1분·5분·15분·1시간 뒤 다시 보낸다. 5번째 시도 또는 생성 후 1일이 지나면 `FAILED` |
| 구독 만료 | 404·410이면 구독과 그 전달을 지운다 |
| 거절 | 그 밖의 4xx는 다시 보내지 않는다(`FAILED`) |
| 보존 | 끝난 전달은 7일, 알림이 삭제되면 함께 삭제 |

수신 끄기·읽음·계정 확인은 모두 보낼 때 판정한다. 야간 보류나 재시도로 기다리던 전달에도 그 사이의 변경이 반영된다.

### 4.3 저장 구조 (V65·V66)

- `push_subscriptions`: 계정, 구독 당시 역할, endpoint(UNIQUE), 공개키·인증 비밀. 같은 기기에서 다른 계정으로 구독하면 그 계정으로 옮긴다.
- `push_deliveries`: 알림·구독(CASCADE), 상태, 시도 횟수, 보낼 시각, 끝난 시각, 마지막 오류. 대기 상태와 끝난 시각 유무가 일치한다(CHECK).
- `push_muted_types`(V66): (계정, 알림 유형) PK. 계정 단위라 그 계정의 모든 기기에 적용된다. 알림 자체는 그대로 저장·표시된다.

### 4.4 API

| API | 설명 |
|---|---|
| `GET /api/push/config` | 사용 여부, VAPID 공개키, 야간 시간 |
| `PUT /api/push/subscriptions` | 이 기기 구독 저장. 앱을 열 때마다 다시 보내 브라우저가 바꾼 구독을 반영한다. |
| `POST /api/push/subscriptions/remove` | 내 구독 해제 |
| `GET /api/push/preferences` | 내 역할이 받는 유형과 유형별 푸시 여부 |
| `PUT /api/push/preferences/{type}` | `{ "enabled": … }`로 유형별 푸시를 켜고 끈다. 내 역할이 받지 않는 유형은 400 |
| `POST /api/push/test` | 내 모든 기기로 즉시 테스트 푸시. 야간 제한을 받지 않는다. |

VAPID 키가 없으면 사용 안 함으로 응답하고 구독·테스트는 `PUSH_DISABLED`(409)다. 인증이 꺼진 요청은 `PUSH_ACCOUNT_REQUIRED`(409)다.

### 4.5 프론트

- 설정 `휴대폰 알림` 탭에서 기기별로 켜고 끄며 테스트 알림을 보낸다. 모든 역할이 쓴다. 지원하지 않는 브라우저, iPhone 홈 화면 미설치, 권한 차단, http 접속은 이유를 안내한다. 같은 탭의 `받을 알림`에서 계정 단위로 유형별 푸시를 끈다.
- 앱 셸(`PushDeviceSync`)이 페이지를 처음 열 때 이 브라우저 구독을 서버에 다시 보낸다. 브라우저가 구독을 바꿔도 설정 화면을 열지 않고 복구된다.
- 로그아웃하면 이 브라우저 구독을 서버와 브라우저에서 해제한다(최대 3초 기다린 뒤 로그아웃 진행). 켠 계정은 `localStorage`에 남겨 같은 사람이 다시 로그인하면 묻지 않고 다시 구독하고, 다른 계정의 로그인은 구독을 가져가지 않는다. 프로필을 쓰면 계정은 프로필이고, 프로필을 바꿀 때도 로그아웃과 같이 해제한다.
- 푸시 문구는 `notificationText.ts` 하나에서 정한다. `public/sw.js`는 `pwa/sw.template.js`와 이 모듈로 생성하며(`npm run sw:build`), `npm run check`가 생성본 일치를 검사한다.
- 알림을 누르면 `/notifications/open/{id}`가 읽음 처리 뒤 대상 화면으로 이동한다. 열린 창이 있으면 그 창을 쓴다.

### 4.6 검증

| 범위 | 검증 |
|---|---|
| 암호화·VAPID | RFC 8291 부록 A 벡터, 로컬 HTTP 서버로 보낸 요청 복호화·서명 검증, 응답 분류 (단위) |
| 설정 | VAPID 값 짝, 야간 경계, endpoint 허용 (단위) |
| 전달 | 역할별 대기 생성, 야간 보류, 읽음 생략, 유형 끄기(대기 중 변경 포함), 계정 삭제·역할 변경 시 구독 삭제, 재시도·포기, 만료 구독 삭제, 구독 이동·해제, 비활성 (H2 통합) |
| 동시성·제약 | 같은 키 8개 동시 발행 → 기기당 대기 1건, CHECK·부분 UNIQUE·CASCADE, 유형 끄기 중복 무시와 조회 조인 (PostgreSQL E2E) |
| 프론트 | 브라우저 지원 판정·키 변환·앱 열 때 재구독 판정·유형 이름 단위 테스트, 서비스워커 생성본 검사 |

## 5. 대상·종류 등록 계획

- 상태: A(종류 등록·받는 대상·프론트 렌더러)·B(대상 기록·상태 계약·대상 1개 바로 열기)·C(알림 상세·처리됨 표시)·D(자동 매칭 예약 실행) 구현.
- 배경: 1단계의 알림은 대상을 기록하지 않아 프론트가 필터로 비슷한 목록을 연다. 알림 종류·내용 키·문구·이동 화면이 알림 모듈과 `features/notifications`에 모여 있어, 자동 매칭·스캔·AI 질문이 붙으면 알림 쪽이 모든 업무를 알게 된다.

### 5.1 원칙

- 알림은 대상을 가리키기만 한다. 대상의 현재 상태와 처리 명령은 소유 모듈이 가진다. 알림 안에 확정·취소·답변 버튼을 두지 않는다.
- 알림 종류는 발행하는 모듈이 정의하고 알림 모듈에 등록한다. 알림 모듈과 `features/notifications`는 업무를 모른다.
- 종류·내용 키·대상 종류는 한곳에서 선언하고 OpenAPI로 내보내 프론트 타입이 이를 따른다. 백엔드와 프론트가 같은 키 이름을 따로 적지 않는다.
- 사람이 확인할 일은 모듈마다 모양이 달라도 된다(경매 검토 항목, 유찰 추정 결과 행, 이후의 매칭 검토·AI 질문). 알림·대시보드·AI가 보는 공통점은 아래 대상 상태 계약 하나다.

### 5.2 종류 등록

```java
// sales.auction: 모듈이 자기 종류를 상수로 정의하고 bean으로 등록한다.
static final NotificationTypeDefinition WINDOW_EXPIRED =
    NotificationTypeDefinition.of("AUCTION_WINDOW_EXPIRED", WARNING)
        .audience(Audience.role("ADMIN"))
        .counts("lots")
        .attributes(required("businessDate"))
        .targets(AuctionTargetKinds.REVIEW_ITEM);
```

- 정의: 종류 코드, 중요도, 받는 대상 방식(5.3), counts 키, attributes 키(필수·선택), 허용 대상 종류.
- 등록: 모듈이 `NotificationTypeCatalog` bean으로 정의 목록을 내놓고, 알림 모듈의 레지스트리가 시작할 때 모은다. 코드 중복, 형식(`[A-Z][A-Z0-9_]{2,59}`), 대상 종류의 상태 조회 구현 누락이면 시작에 실패한다.
- 발행 검사: 등록되지 않은 종류, 선언에 없는 키, 필수 키 누락, 허용되지 않은 대상 종류, 받는 대상 방식 위반은 `publish`가 거절한다. 생산자 테스트에서 바로 드러난다.
- 코드: 기존 세 코드는 그대로 둔다. DB가 이미 문자열로 저장해 데이터 변경이 없다. 새 코드는 소유 업무 접두어(`AUCTION_`, `SLIP_`, `MATCHING_`, `AI_`, `DEVICE_`)를 붙인다.
- `NotificationType` enum은 없애고 엔티티·수신 끄기 테이블·API는 문자열 코드를 쓴다. 컴파일 시점의 누락 검사는 시작 검사와 프론트 타입 검사(5.6)로 대신한다.
- OpenAPI: customizer가 레지스트리에서 종류 코드 enum과 종류별 응답 스키마(counts·attributes 속성과 필수 여부)를 만든다. 응답을 `type`으로 구분한 union이라 프론트가 종류를 좁히면 키 오타가 컴파일 오류다. 전송 JSON 모양은 바뀌지 않는다.
- 내용 변경: 알림이 90일 남으므로 키는 선택 키로만 추가한다. 키 삭제·이름 변경·종류 삭제는 마이그레이션으로 기존 행을 바꾸거나 지운다(V67과 같은 방식). 버전 필드는 두지 않는다.
- 묶음 키 앞부분은 종류 코드에서 만든다. 생산자는 뒤쪽 범위(업무일, `경매장:경매일`)만 넘긴다.

### 5.3 받는 대상

| 방식 | 뜻 | 예 |
|---|---|---|
| `role(R)` | 역할 R을 가진 모든 계정 | 경매 사건 3종(ADMIN) |
| `person()` | 발행할 때 지정한 사람 하나(프로필을 쓰면 프로필 ID, 아니면 계정) | AI 질문, 장치 담당자 |

- 정의가 방식을 고정한다. `person()` 종류는 draft에 받는 사람을 반드시 넣고, `role` 종류는 넣지 못한다.
- 저장: `recipient_role`을 nullable로 바꾸고 `recipient_username`을 추가한다. 둘 중 하나만 있다(CHECK). 계정별 최신순 인덱스를 추가한다.
- 한 알림의 받는 대상은 하나다. 여러 사람에게 보낼 일은 역할로 보내거나 사람마다 발행한다. 사람 대상의 묶음 키에는 받는 사람을 넣는다(`test-personal:user-a:<범위>`).
- 목록·읽음·모두 읽음은 `recipient_role IN (내 역할) OR recipient_username = 나`로 고른다. 받는 대상이 아니면 404는 그대로다.
- 푸시: 발행할 때 역할이 맞는 구독과 받는 사람이 맞는 구독에 전달 행을 만든다. 보낼 때 로그인 확인(`AccountDirectory`)은 구독의 사람·역할을 지금처럼 본다.
- 받을 알림 설정: 내 역할이 받는 종류와 `person()` 종류를 보여 준다.

### 5.4 대상 기록

```java
publisher.publish(NotificationDraft.of(WINDOW_EXPIRED, source)
    .scope(today)                                       // 묶음 범위
    .count("lots", items.size())
    .attribute("businessDate", today)
    .targets(items.stream()
        .map(item -> new NotificationTarget(REVIEW_ITEM, item.getLot().getId() + ":" + item.getId()))
        .toList()));
```

- `NotificationTarget(kind, ref)`: 종류는 소유 모듈이 등록한 대상 종류 코드, ref는 소유 모듈이 정한 문자열이다. 열 때 필요한 상위 식별자를 포함할 수 있다(`4182:9931` = 품목:검토 항목). 형식은 소유 모듈의 백엔드와 프론트만 안다.
- `subject`는 대상으로 바꾼다. 한 알림에 여러 종류의 대상이 섞일 수 있다(자동 매칭 결과 = 전표 + 품목 + 결과 행).
- 저장: `notification_targets(notification_id, kind, ref, first_occurrence)`. PK (알림, 종류, ref), 알림 삭제 시 CASCADE. 병합할 때 알림 행 잠금 안에서 이미 있는 ref를 종류별 `IN` 조회로 거른 뒤 새 대상만 넣어 합집합을 만든다. 잠금 안이라 동시 발행에도 중복이 생기지 않고, PK가 마지막 방어선이다.
- 알림 행의 `target_count`·`targets_truncated`가 저장된 대상 수와 상한 초과 여부를 가진다. 목록은 `target_count = 1`인 알림의 대상만 페이지 ID로 한 번에 읽는다.
- 상한: 알림 하나에 200개까지 저장하고 넘친 대상은 버리며 `targets_truncated`를 표시한다. 정확한 건수는 counts가 맡는다. 유찰 추정·기간 만료는 한 번에 2000건까지 판정한다.
- 기존 subject 행은 V69에서 대상으로 옮기고(`first_occurrence` 1, `target_count` 1) subject 컬럼을 지운다. 대상이 없는 기존 경매 알림은 지금처럼 필터 목록으로 연다.

| 종류 | 대상 종류 | ref | 생산 지점 변경 |
|---|---|---|---|
| `AUCTION_RESULT_ARRIVED` | `AUCTION_RESULT_DAY` | `경매장ID:경매일` | 없음(subject 이전) |
| `AUCTION_ROUND_FAILURE_INFERRED` | `AUCTION_INFERRED_FAILURE` | `품목ID:결과행ID` | `inferRoundFailure`가 결과 행을 돌려주고, 모아 flush 뒤 발행 |
| `AUCTION_WINDOW_EXPIRED` | `AUCTION_REVIEW_ITEM` | `품목ID:검토항목ID` | `expireAuctionWindow`가 검토 항목을 돌려주고, 모아 flush 뒤 발행 |

- 대상 종류 코드는 `AuctionNotificationTypes`의 상수다. 종류 정의의 `.targets(...)`에 없는 대상 종류는 발행이 거절한다.

- 유찰 추정에 검토 항목을 새로 만들지 않는다. 대상 상태 계약이 모양 차이를 가리므로 기존 결과 행의 확정·취소 기록을 그대로 상태로 쓴다. 검토 필요 수와 정산 차단 규칙이 바뀌지 않는다.

### 5.5 대상 상태 계약

```java
// notification.api: 대상을 가진 모듈이 구현한다. 한 bean이 여러 대상 종류를 판정할 수 있다.
interface NotificationTargetReader {
  Set<String> kinds();
  Map<String, NotificationTargetState> read(String kind, Collection<String> refs);
  // 알림 상세에 보일 값(이름·날짜·수량). 문구는 프론트가 만든다. 기본은 없음
  default Map<String, Map<String, String>> describe(String kind, Collection<String> refs);
}
```

- 종류 정의가 가리키는 대상 종류마다 reader가 정확히 하나 있어야 한다. 없거나 둘이면 시작에 실패한다. 경매는 `AuctionNotificationTargetReader` 하나가 세 종류를 판정한다.
- 결과에 없는 ref(행이 지워짐, 형식이 틀림)는 GONE으로 본다. reader가 없어진 종류의 옛 대상도 GONE이다.
- 의존 방향은 지금처럼 발행 모듈 → `notification.api`다. 알림 모듈이 업무 모듈 API를 읽지 않아 순환이 없다.
- 상태: `OPEN` 처리할 일이 남음, `CLOSED` 처리됨(확정·취소·해결), `GONE` 원본이 없어짐, `NONE` 처리 개념이 없음(결과 묶음).
- 판정은 소유 모듈 한곳에서 한다. 프론트는 상태를 받아 표시만 한다.

| 대상 종류 | 판정 |
|---|---|
| `AUCTION_REVIEW_ITEM` | 검토 항목 `OPEN`이면 OPEN, `RESOLVED`·`DISMISSED`면 CLOSED |
| `AUCTION_INFERRED_FAILURE` | 확정·취소 기록이 없고 수량이 남아 있으면 OPEN, 확정·취소되었거나 실제 결과로 수량이 0이 되면 CLOSED, 결과 행이 없어졌으면 GONE |
| `AUCTION_RESULT_DAY` | NONE |

- 읽기는 대상 묶음 단위의 `IN` 조회 한 번이다. 반복문 안에서 조회하지 않는다. `describe`도 종류마다 조회 한 번과 경매장 이름 일괄 조회 한 번이다.
- `describe` 값: 결과 묶음은 `auctionHouseName`·`auctionDate`, 품목 대상은 품목의 `auctionHouseName`·`shipmentDate`·`itemName`·`varietyName`·`grade`·`quantity`에 검토 항목은 `windowEndDate`, 유찰 추정은 `auctionDate`·`failedQuantity`를 더한다. 값만 보내고 문구·날짜 형식은 프론트 렌더러가 정한다. 없어진 대상은 값이 없다.
- 같은 계약을 이후 대시보드 확인 필요 집계와 AI 에이전트의 "열린 일" 조회에 쓸 수 있다. 이번 범위에서는 알림만 쓴다.

### 5.6 프론트 등록

```ts
// features/sales/lib/auctionNotificationWording.ts: 문구. 실행 시 import 없음(타입만)
export const auctionNotificationWording = {
  AUCTION_WINDOW_EXPIRED: {
    title: "경매 기간 만료",                       // 받을 알림 설정의 이름도 된다
    detail: ({ counts }) => `출하 품목 ${counts.lots}건 · …`,
  },
} satisfies NotificationWordings<"AUCTION_WINDOW_EXPIRED" | …>;

// features/sales/lib/auctionNotificationRenderers.ts: 문구 + 열 화면. 공개 index로 내놓는다
export const auctionNotificationRenderers = {
  AUCTION_WINDOW_EXPIRED: {
    ...wording.AUCTION_WINDOW_EXPIRED,
    open: () => salesHref("auction", { reviewOnly: "true" }),
    openTarget: ({ ref }) => lotHref(ref),          // 대상 1개·상세의 각 행 → 그 품목
    describeTarget: ({ ref, facts }) => lotText(ref, facts, …), // 상세 행 이름과 세부(조각마다 한 줄)
  },
} satisfies NotificationRenderers<keyof typeof wording>;
```

- 종류별 응답 타입: 생성 타입의 `NotificationResponse`가 `type`으로 구분한 union이라 `NotificationContent<"AUCTION_WINDOW_EXPIRED">`의 `counts`는 `{ lots: number }`다. 선언 밖 키를 읽으면 컴파일 오류다.
- `features/notifications`는 렌더러 타입, provider, 화면만 가진다. 판매 기능은 알림 기능의 타입만 가져오고, 알림 기능은 판매 기능을 모른다.
- 조립: `widgets/app-shell/notificationRenderers.ts`가 기능별 렌더러를 모아 `satisfies NotificationRenderers`로 빠짐을 검사하고, `AppShell`이 `NotificationRenderersProvider`로 넘긴다. 헤더 알림, 휴대폰 알림 열기, 받을 알림 설정이 이 provider를 쓴다.
- 주소 변환은 화면을 가진 기능이 한다. 알림 기능은 판매 화면의 URL 파라미터 이름을 모른다.
- 서비스워커: `frontend/pwa/notification-wording.json`에 문구 모듈과 내보내는 이름을 적는다. `npm run sw:build`가 모듈마다 TypeScript를 변환해 자기 범위로 감싸 `public/sw.js`에 넣는다. 실행 시 import가 남거나, 모은 종류가 생성 타입의 `NotificationType`과 다르거나(빠짐·없는 종류), 같은 종류가 두 번 나오면 실패한다. 번들러를 새로 들이지 않는다.
- 모르는 종류(새 서버)는 일반 문구 "새 알림"으로 보이고 이동하지 않는다. 서비스워커는 문구 함수가 실패해도 제목은 보인다.
- 새 종류를 추가하는 순서: 백엔드 catalog에 정의 → `generate_openapi.py`·`npm run api:types` → 소유 기능에 문구·렌더러 → 조립 파일에 렌더러 → 새 문구 모듈이면 `notification-wording.json`에 추가 → `npm run sw:build`.

### 5.7 열기와 알림 상세

| 대상 | 동작 |
|---|---|
| 1개 | 소유 기능의 `openTarget`으로 그 대상을 선택한 화면을 연다. 필터는 걸지 않는다 |
| 여러 개 | 알림 상세 `/notifications/{id}`를 연다 |
| 기록 없음(옛 알림) | 지금처럼 필터 목록을 연다 |

- API: 목록 응답에 `targetCount`, `targetsTruncated`, 대상이 1개일 때 그 대상을 넣는다. `GET /api/notifications/{id}`는 알림 하나, `GET /api/notifications/{id}/targets`는 저장된 대상 전부(최대 200)와 소유 모듈이 판정한 상태·표시값(`facts`)을 돌려준다. 받는 대상이 아니면 404.
- 알림 상세: 제목·설명, 남음·처리됨·없어짐 건수, `목록에서 보기`(렌더러 `open`), 대상 목록. 행은 소유 기능의 `describeTarget` 문구와 상태 배지(남음·처리됨·없어짐, NONE은 없음)를 보이고 `openTarget`으로 연다. 없어진 대상은 열지 않는다. 지금 상태를 보여 주므로 알림 이후 처리된 대상은 처리됨으로 보이고, 대상 화면에서 돌아오면 다시 조회한다. 상한을 넘은 알림은 일부만 기록했다고 안내한다.
- 휴대폰 알림을 누르면 `/notifications/open/{id}`가 같은 규칙으로 이동한다.
- 경매 결과 화면: 대상 `경매장ID:경매일|none`을 `?group=["경매일",경매장ID]`로 연다(날짜 없으면 `""`). `group`이 현재 목록 페이지에 없으면 `GET /api/auction-results/group?auctionDate&auctionHouseId`로 그 묶음과 필터 없는 목록에서의 순서(`position`)를 조회해 연다. 필터가 없으면 목록을 그 묶음이 있는 페이지로 옮겨 행을 선택 표시하고, 필터가 걸려 있으면 목록은 그대로 두고 상세만 연다. 조회 중에는 다른 묶음을 먼저 보이지 않고, 묶음이 없어졌으면(404) 첫 묶음을 연다.
- 경매 관리: 대상 `품목ID:…`를 `?lotId=품목ID`로 연다. 목록 필터와 무관하게 상세를 따로 조회한다.
- OpenAPI: 종류별 응답 스키마의 `target.kind`가 그 종류가 선언한 대상 종류 enum이다. 프론트 `openTarget`·`describeTarget`은 대상 종류가 있는 종류에만 필요하고 빠지면 컴파일 오류다.

### 5.8 구현 순서

| 순서 | 범위 | 동작 변화 |
|---|---|---|
| A (구현) | 종류 등록·레지스트리·발행 검사, 받는 대상(V68), OpenAPI 종류별 스키마, 프론트 렌더러 등록·서비스워커 문구 모음 | 없음 |
| B (구현) | 대상 기록(V69: 대상 테이블, subject 이전·삭제), 대상 상태 계약과 경매 구현, 생산자 대상 전달, 목록 응답·대상 API, 대상 1개 바로 열기, 경매 결과 묶음 단건 조회 | 알림이 정확한 대상을 연다 |
| C (구현) | 알림 단건 조회, 대상 전체·표시값 조회(`describe`), 알림 상세 화면, 처리됨 표시 | 대상 여러 개 알림이 상세를 연다 |
| D (구현) | 팩스 결과 저장 직후 자동 매칭 예약 실행([다음 단계](#7-다음-단계) 2단계). 결과는 새 종류 대신 도착 알림에 보충한다 | 도착 알림에 자동 연결·검토 필요 건수 |

- A·B·C는 각각 PR 하나다. 데모 비식별화 허용 목록은 V68·V69의 컬럼 변경과 `notification_targets`(데모에서 비움)를 반영한다.
- 후속: 보낼 시점에 대상이 모두 CLOSED면 푸시를 보내지 않는 규칙, 알림에서 연 화면의 "알림에서 열림" 띠(이전·다음 대상), 경매 결과의 새 결과 표시.

### 5.9 검증

| 범위 | 검증 |
|---|---|
| 등록 | 코드 중복·형식·대상 상태 조회 누락 시 시작 실패 (단위) |
| 발행 검사 | 미등록 종류, 선언 밖 키, 필수 키 누락, 허용 밖 대상, 받는 대상 방식 위반 거절 (H2 통합) |
| 받는 대상 | 역할·계정 대상별 목록·읽음·모두 읽음·404, 계정 대상 푸시 생성과 계정 삭제 시 구독 정리 (H2 통합) |
| 대상 | 병합 시 합집합, 동시 발행 시 중복 없음, 200개 상한, subject 이전, CHECK (PostgreSQL E2E) |
| 상태 계약 | 경매 대상 종류별 OPEN·CLOSED·GONE 판정, 대상 수와 무관한 쿼리 수 (PostgreSQL E2E·쿼리 수 회귀) |
| OpenAPI | 종류별 스키마 생성, 생성 TypeScript가 `type`으로 좁혀지는지 (`npm run api:types` 후 타입 검사) |
| 프론트 | 렌더러 빠짐 컴파일 오류, 대상 1개·여러 개·기록 없음 열기, 경매 결과 묶음 직접 선택 (단위), 서비스워커 번들 생성본 검사 |

## 6. 인프라

### 1단계

| 항목 | 영향 |
|---|---|
| DB | 호스트 PostgreSQL에 V64로 테이블 2개 추가. 백업 dump에 자동 포함 |
| backend | replica 1개 안의 예약 작업. 분산 잠금 불필요. 발행 SQL은 replica가 늘어도 안전 |
| 모니터링 | `notification-retention` 지표 추가. 실패 알림 규칙은 아직 없다(후속) |
| 데모 | 두 테이블을 비식별화 허용 목록에 추가하고 데모 복사본에서 비운다. 데모 backend는 알림을 만드는 수집·추정 작업이 없다 |

### 4단계

| 항목 | 영향 |
|---|---|
| DB | V65·V66으로 테이블 3개 추가. 백업 dump에 자동 포함 |
| Secret | `PUSH_VAPID_PUBLIC_KEY`·`PUSH_VAPID_PRIVATE_KEY`·`PUSH_VAPID_SUBJECT`. `scripts/generate-vapid-keys.mjs`로 만들고 Secret과 별도로 백업한다. 키를 바꾸거나 잃으면 모든 기기가 다시 구독해야 한다. 없으면 푸시만 꺼진다 |
| 네트워크 | backend에서 푸시 서비스로 나가는 HTTPS. 운영 NetworkPolicy 없음 |
| 접속 | 휴대폰 구독은 HTTPS 접속에서만 된다. iPhone은 홈 화면에 설치한 PWA에서만 받는다. `sw.js`는 이미 프록시 예외다 |
| 모니터링 | `push-delivery` 지표 추가. 실패 알림 규칙은 아직 없다(후속) |
| 데모 | 세 테이블을 허용 목록에 추가하고 데모 복사본에서 비운다. 데모에는 VAPID 키를 두지 않아 발송이 꺼진다 |

### 이후 단계

| 단계 | 인프라 |
|---|---|
| 대상·종류 등록 | V68(받는 대상 컬럼)·V69(`notification_targets`, subject 컬럼 삭제). 데모 비식별화 허용 목록 갱신. 새 인프라 없음 |
| 3 SSE | 기존 AI 전표 SSE 경로(Traefik → Next.js `/api` 프록시, 버퍼링 없음, 10분 재연결)를 재사용한다. replica 1개라 메모리 전달로 충분하고, 늘어나면 PostgreSQL `LISTEN/NOTIFY`를 검토한다. |
| 5 AI 질문 | sub-pc의 `ai-runtime`을 사건 발생 시 backend가 호출한다. |
| 6 스캐너 | 장치에서 backend로 들어오는 경로(운영 도메인 + 장치 토큰 또는 LAN 전용 Ingress)와 장치 응답 없음 감시 위치를 정한다. |

## 7. 다음 단계

| 단계 | 범위 |
|---|---|
| 2 | 구현. 팩스 수집이 새 결과 행을 저장한 주기에 자동 매칭(실행자 없음, 현재 규칙 버전)을 실행하고 연결·새 검토 필요 건수를 도착 알림에 보충한다. 버튼 실행은 보충하지 않는다. 경매 모듈 안의 생산자라 다른 모듈의 종류 등록은 전표 자동 스캔(6단계) 때 확인한다 |
| 3 | 사용자별 SSE로 새 알림 신호 전달 |
| 4 | 구현 |
| 5 | AI 에이전트 질문(질문 대상 모듈, 구조화된 선택지, 답변 → 기존 도메인 명령) |
| 6 | 전표 자동 스캔 장치 연동(장치 인증, 수집 경로, 장치 응답 없음 감시) |
| 별도 | aT 결과 수집 알림. 신규 판정 방법을 확인한 뒤 붙인다. |

외부 상시 에이전트(dots 등)를 붙이더라도 질문·답변·감사의 원본은 GMS에 둔다. 외부 에이전트에는 읽기와 "GMS에 질문 생성" 계약만 연다.

## 8. 남은 결정

| 항목 | 현재 |
|---|---|
| 받는 역할 | 경매 사건 3종 모두 ADMIN. WORKER 확대는 사용 확인 후 종류 정의만 바꾼다. |
| 보존 기간 | 90일 |
| 실패 알림 규칙 | `notification-retention`·`push-delivery` 실패 규칙을 home-infra에 추가하면 GMS `docs/contracts.md`의 지표 이름 계약도 갱신한다. |
| 알림 받을 기기 | 실제 기기(Android Chrome, iPhone 홈 화면 PWA)로 운영 HTTPS에서 확인한다. |
