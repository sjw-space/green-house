# 인증과 인가

## 방식

- JWT가 아닌 서버 세션 방식.
- 로그인 성공 시 백엔드가 `JSESSIONID` 쿠키를 발급.
- 프론트엔드는 API 요청에 쿠키를 포함해 인증 상태 유지.
- 기본 권한은 `ADMIN`, `WORKER`.
- 세션 유지 시간은 기본 7일.
- 로그인된 요청이 계속 들어오면 서버 세션과 쿠키 만료 시간이 다시 7일로 연장.
- API가 `401`을 반환하면 프론트엔드는 로그인 화면으로 이동.
- `403`은 접근 거부로 처리하며 현재 화면에서 오류를 안내하고 로그인 화면으로 이동하지 않음.
- 허용된 프론트 Origin의 API 요청은 `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`를 허용. 거래처 수정의 `PUT`도 같은 정책 적용.

## 기본 계정

운영 배포 시 아래 환경변수로 반드시 변경. `APP_ENV`가 `dev`가 아닌데 두 비밀번호 중 하나라도 비어 있거나 기본값(`admin`·`worker`·Secret 템플릿의 `change-me`)이면 backend가 시작하지 않는다. 데모 모드와 `AUTH_ENABLED=false`는 이 검사를 하지 않는다.

```text
ADMIN_USERNAME
ADMIN_PASSWORD
WORKER_USERNAME
WORKER_PASSWORD
```

로컬 기본값:

```text
admin / admin
worker / worker
```

## 프로필 (`AUTH_PROFILES`)

운영은 공용 계정 하나로 로그인한 뒤 사용하는 사람의 프로필을 고른다. 알림 읽음, 휴대폰 알림 구독, 받을 알림 설정, 감사 기록이 사람별로 남아야 하지만, 가족이 쓰는 앱이라 사람마다 비밀번호를 두지 않는다.

```text
AUTH_PROFILES=<id>:<표시 이름>, ... (쉼표 또는 줄바꿈으로 구분)
```

- id는 영문 소문자·숫자·`.`·`_`·`-` 1~30자다. 기록은 id로 남으므로 표시 이름만 바꾸면 기록이 이어지고, id를 바꾸면 이전 id의 읽음·구독·설정은 이어지지 않는다.
- 표시 이름은 각자 설정 `프로필` 탭에서 바꾼다. 지금 고른 프로필의 이름만 바꿀 수 있고, 저장하면 다시 로그인하지 않아도 바로 보인다. 프로필에 비밀번호가 없으므로 다른 프로필을 골라 그 이름을 바꾸는 것까지 막지는 않는다.
- 앱에서 바꾼 이름은 DB(`auth_profile_names`)에 두고 `AUTH_PROFILES`의 이름보다 우선한다. 한 번 바꾼 뒤에는 `AUTH_PROFILES`의 이름을 고쳐도 화면에 반영되지 않는다. 프로필의 추가·삭제와 id는 `AUTH_PROFILES`로만 정한다.
- 화면에서 사람을 이름으로만 구별하므로 다른 프로필이 쓰는 이름으로는 바꿀 수 없다(`409 PROFILE_NAME_TAKEN`). 설정에서 뺀 프로필의 이름은 다시 쓸 수 있다. 이름 변경은 감사 기록에 남는다.
- 형식이 틀리면 backend가 시작하지 않는다. 오류에는 몇 번째 항목인지 나온다.
- 비우면 프로필 없이 로그인한 계정이 사용자다(로컬 개발·테스트 기본).
- 프로필에는 비밀번호와 역할이 없다. 고르면 세션의 사용자 이름이 프로필 id로 바뀌고 역할은 로그인한 계정의 것을 그대로 쓴다. 운영은 ADMIN 계정 하나로 로그인한다.
- 로그인 뒤 프로필을 고르기 전에는 `/api/auth/**` 밖의 API가 `403 PROFILE_REQUIRED`다. 화면은 프로필 선택(`/profiles`)으로 이동한다.
- 브라우저는 마지막에 고른 프로필을 기억해 다음 로그인 때 묻지 않고 고른다. 사이드바의 `프로필 바꾸기`로 다른 사람으로 바꾸며, 이때 이 기기의 휴대폰 알림 구독은 로그아웃처럼 해제된다.
- 프로필을 바꾸면 세션 ID를 새로 발급한다. 세션은 메모리에 있으므로 목록을 바꿔 backend를 재시작하면 모두 다시 로그인한다.

## 환경변수

```text
AUTH_ENABLED=true
SESSION_TIMEOUT=7d
SESSION_COOKIE_MAX_AGE=7d
SESSION_COOKIE_SECURE=false
AUTH_PROFILES=
FRONTEND_ORIGIN_PATTERNS=http://localhost:*,http://127.0.0.1:*
```

`SESSION_COOKIE_SECURE=true`이면 세션 쿠키를 HTTPS로만 보낸다. 운영·스테이징 ConfigMap은 `true`, HTTP로 접속하는 로컬과 dev 클러스터는 `false`다.

테스트 프로필은 기존 API 테스트 보호를 위해 `AUTH_ENABLED=false`.

## 로그인 시도 제한

- 같은 접속 주소에서 로그인 성공 없이 10분 안에 10회를 넘게 시도하면 `429 LOGIN_ATTEMPTS_EXCEEDED`와 `Retry-After`를 반환한다. 막힌 동안에는 맞는 비밀번호도 거절하고, 첫 시도부터 10분이 지나면 풀린다.
- 계정이 아니라 접속 주소로 센다. 모두 공용 계정을 쓰므로 계정을 잠그면 외부인이 농장 전체의 로그인을 막을 수 있다. 이미 로그인한 세션은 영향받지 않는다.
- 접속 주소는 Traefik이 붙이는 `X-Forwarded-For`에서 읽는다(운영 ConfigMap의 `SERVER_FORWARD_HEADERS_STRATEGY=framework`). 이 설정이 없으면 모든 접속이 proxy 주소 하나로 세어진다.
- 횟수는 메모리에만 두므로 backend를 재시작하면 초기화된다. 제한이 시작될 때 접속 주소를 경고 로그로 남긴다.

## 데모 모드

- `DEMO_MODE=true`이면 세션 없이 모든 API 요청에 `demo`, `ROLE_DEMO` 인증 주체를 적용한다.
- 요청 본문의 작업자·생성자 값은 데모 환경에서 `demo`로 덮어쓴다.
- 로그인과 로그아웃, 작업 유형 변경, 거래처 정산 설정 변경은 차단한다.
- 정산 설정 변경은 실제 `/api/business-partners/{partnerId}/settlement-settings` 경로에서 차단한다. 같은 경로의 조회는 허용한다.
- 읽기·쓰기 요청 한도와 요청 본문 크기 제한을 적용한다.
- `AUTH_ENABLED=false`는 데모 모드가 아니라 테스트용 인증 비활성화 설정이다.
- 프론트엔드는 로그인 화면을 우회하고 상단에 데이터 초기화 안내를 표시한다.

## 권한

- `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`: 인증 API
- `GET /api/auth/profiles`, `PUT /api/auth/profile`: 로그인 필요. 프로필 목록과 이 세션의 프로필 선택
- `PUT /api/auth/profile/name`: 프로필을 고른 세션만. 지금 고른 프로필의 표시 이름 변경
- `/api/auth/context`: 인증 여부와 무관하게 농장 업무일자와 시간대를 제공하는 런타임 컨텍스트 API
- `GET /api/work-types` (활성 목록): 로그인 필요. 작업 등록과 난 묶음 자리 이동이 사용한다.
- 그 외 `/api/work-types/**`(`includeInactive=true` 조회, 메타데이터, 변경)와 `/api/auction-matching-rules`: `ADMIN` 전용
- 설정 화면은 `ADMIN`에게만 작업 유형·경매 매칭 규칙 섹션을 표시한다. 인증이 꺼진 환경에서는 모두 표시한다.
- 그 외 `/api/**`: 로그인 필요
- `/actuator/health`, `/actuator/prometheus`, Swagger/OpenAPI 문서: 공개. Ingress는 backend에 `/api`·`/api-docs`·`/swagger-ui`만 연결하므로 actuator는 클러스터 안에서만 접근된다. 그 외 actuator endpoint는 노출하지 않는다.

계정 저장소를 변경할 때는 `UserDetailsService` Bean을 제공한다. 기본 환경변수 계정은
별도 계정 조회 구현이 없는 경우에만 구성하며, 세션 방식과 업무 모듈은 유지한다.

프론트엔드는 루트 Server Component에서 `/api/auth/context`를 조회하고 모든 입력 폼의
기본 날짜에 `businessDate`를 사용한다. 브라우저의 UTC 날짜를 업무일자로 사용하지 않는다.

AI 전표 추출은 기존 세션 인증을 사용하며 DEMO 역할은 호출할 수 없다. 내부 도구 API는 브라우저 세션과 분리된 실행별 임시 토큰으로 보호한다. 토큰은 Spring에서 인증된 요청자에 연결하고 품종·거래처 검색만 허용하며 실행 종료·deadline 이후 무효화한다.

AI 사진 등록 대화는 로그인 세션과 별도인 임시 식별자이며 생성한 사용자만 추출·사진 제거·종료할 수 있다. 대화 ID 자체로 다른 사용자의 권한을 얻을 수 없다. 대화를 이어도 내부 조회 권한은 매 요청 새 토큰으로 제한한다.
