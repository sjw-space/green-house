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

## 계정

계정은 DB가 아니라 설정에서 관리한다. 사용자가 적고 거의 늘지 않으므로 가입·계정 관리 화면은 두지 않는다.

### 1인 1계정 (`AUTH_ACCOUNTS`)

운영은 사람마다 계정을 둔다. 알림 읽음과 감사 기록이 사용자 이름별로 남기 때문이다.

```text
AUTH_ACCOUNTS=<사용자>:<ADMIN|WORKER>:<bcrypt 해시>, ... (쉼표 또는 줄바꿈으로 구분)
```

- 사용자 이름은 영문·숫자·`.`·`_`·`-` 1~50자. 중복할 수 없다.
- 역할은 `ADMIN` 또는 `WORKER`.
- 비밀번호는 평문이 아닌 bcrypt 해시만 받는다(`$2a$`, `$2b$`, `$2y$`). Secret이 노출돼도 원문은 알 수 없다.
- 형식이 틀리면 backend가 시작하지 않는다. 오류에는 몇 번째 계정인지만 나오고 해시는 나오지 않는다.

해시는 `scripts/hash-password.sh`로 만든다. 비밀번호는 화면에 보이지 않게 두 번 입력받고(8자 이상) 명령 인자나 셸 기록에 남기지 않는다. docker로 `htpasswd`를 실행한다.

```bash
scripts/hash-password.sh
# 출력된 $2y$12$... 를 <사용자>:ADMIN:<해시> 로 AUTH_ACCOUNTS에 넣는다.
```

계정을 바꾸면 Secret을 갱신하고 backend Pod를 재시작한다. 세션은 메모리에 있으므로 재시작하면 모두 다시 로그인한다. 사용자 이름을 바꾸면 이전 이름의 알림 읽음 기록은 이어지지 않는다.

### 기본 계정 (`AUTH_ACCOUNTS`가 비어 있을 때)

`AUTH_ACCOUNTS`가 비어 있으면 아래 두 계정을 쓴다. 로컬 개발과 기존 배포의 호환용이다.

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

## 환경변수

```text
AUTH_ENABLED=true
SESSION_TIMEOUT=7d
SESSION_COOKIE_MAX_AGE=7d
FRONTEND_ORIGIN_PATTERNS=http://localhost:*,http://127.0.0.1:*
```

테스트 프로필은 기존 API 테스트 보호를 위해 `AUTH_ENABLED=false`.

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
