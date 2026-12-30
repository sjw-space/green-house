# 기능·운영 특화 문서

현재 구현된 기능의 도메인 정책, 운영 절차와 진행 중 개선 계획을 다룬다.

- [판매·경매·정산](sales-auction-settlement.md)
- [전표 이미지 처리](image-processing.md) — 처리 흐름·옵션, 검증 범위와 성능 측정 기준
- [경매 결과 자동 매칭 규칙](aution-result-matching.md)
- [인증·인가](authentication.md) — 세션, 프로필, 로그인 시도 제한, 데모 인증
- [작업 실행·난 그룹](work-operation-and-orchid-collection.md)
- [난 묶음 Mutation Engine 전환 코드 수명](orchid-group-mutation-transition.md)
- [전체 백엔드 리팩터링 계획](backend-refactoring-plan.md) — 13개 모듈의 책임·확장 경계와 단계별 검증 기준
- [ADR-004: 백엔드 아키텍처 전환](../adr/ADR-004-backend-architecture-migration.md) — 완료된 공개 API·SPI·기능 우선 패키지 전환의 결정·검증 기록
- [Mutation Engine 리팩터링 상세](orchid-group-mutation-refactoring-detail.md) — 전체 계획의 하위 상세
- [설정 화면 개선 계획](settings-improvement-plan.md) — 경로 탭 전환, 작업 유형 정책, 경매 규칙 화면, 설정 기반 경매장 일반화
- [알림 기반 계획](notification-plan.md) — 사건 저장·묶음·읽음, 생산자 계약, Web Push 전달, 대상·종류 등록 계획, 단계별 확장 범위
- [휴대폰 화면 점검 결과와 개선 계획](mobile-ui-review.md) — 2026-12-23 점검에서 찾은 문제의 원인 위치, 고치는 방법과 진행 순서
- [데모 환경 운영](demo-operations.md)
- [운영 사진 저장소와 Drive 백업](production-photo-backup.md) — 고정 hostPath·일반 계정·원격 백업·복원

전체 문서 읽는 순서는 [`../00-index.md`](../00-index.md), API 상세는
[`../06-api-guide.md`](../06-api-guide.md)와 `../api/`를 기준으로 확인한다.

- [2026-09-08 Engine 전환 검증](../archive/plans/orchid-engine-cutover-20260908.md) — 완료된 과거 이관의 복원·ACTIVE·멱등성·API smoke 기록

백엔드 구조의 현행 기준은 [아키텍처](../04-architecture.md)다. [최초 목표 설계](../archive/plans/green-house-backend-architecture-final.md)는 보관된 참고 자료다.
