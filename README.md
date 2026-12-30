# Green House — 농장 관리 시스템

[![Verify](https://github.com/sjw-space/green-house/actions/workflows/verify.yml/badge.svg?branch=develop&event=pull_request)](https://github.com/sjw-space/green-house/actions/workflows/verify.yml)

![농장 현황](.github/img/농장현황.png)

비닐하우스 농장의 동·배드·구역과 작물 묶음, 작업 이력, 판매·경매·정산을 관리하는 웹 시스템입니다. 2026년 7월 베타 배포 이후 농장에서 실제로 사용하고 있습니다. 운영 규모는 [sjw-space](https://github.com/sjw-space) 소개에 있습니다.

- **데모**: https://green-house-demo.sjw-project.site/ (비식별화 데이터, 주 1회 초기화)
- **문서**: [문서 목차](docs/00-index.md)에서 개요, 도메인 모델, 아키텍처, 배포 순서로 읽습니다.

## 주요 기능

| 영역 | 기능 |
|---|---|
| 농장 현황 | 동·배드·논리 구역 농장맵, 작물 묶음 배치와 이동 |
| 작업 | 작업 기록, 기간 계획, 구조 변경, 보정. 이동은 작업 이력과 함께 기록 |
| 판매 | 거래처, 판매 전표, A5 출력, 사진으로 전표 자동 입력(AI) |
| 경매 | 경매 출하 lot, 결과, 반환, 팩스 경매 결과 OCR 연동, 공개 경매 실적 수집 |
| 정산·입금 | 경매 정산, 전표·정산 입금, 거래처 잔액 |
| 기준 정보 | 품종, 입고, 자재 |
| 분석·추적 | 조건 선택형 판매 실적, 주요 변경 감사 이벤트 |

상세 화면 흐름은 [기능 요약](docs/03-feature-summary.md)을 참고합니다.

## 구성

```mermaid
flowchart LR
    fe["frontend<br/>Next.js"] -->|/api| be["backend<br/>Spring Boot"]
    be <--> ai["ai-runtime<br/>Node.js · Codex"]
    be --> pg[("PostgreSQL")]
    be --> img["slip-image-core<br/>OpenCV 전표 보정"]
```

| 디렉터리 | 내용 |
|---|---|
| `backend/` | Spring Boot API, Flyway migration, `modules/slip-image-core` |
| `frontend/` | Next.js 화면, 생성된 API 타입 |
| `ai-runtime/` | 전표 사진 자동 입력용 AI 실행기 |
| `k8s/` | k3s 매니페스트(`base`, `overlays/prod·staging·demo·dev`) |
| `deploy/`, `scripts/` | 백업·데모 갱신 systemd 작업, 개발·배포·데이터 점검 스크립트 |
| `docs/` | 도메인·아키텍처·API·배포 문서, OpenAPI |
| `backend-audit/` | 백엔드 구조·성능 점검 기록 |

전체 운영 구성(클러스터, 팩스 수집, 백업, 모니터링)은 [sjw-space](https://github.com/sjw-space) 소개에 있습니다.

## 로컬 실행

필요한 도구: Docker(Compose), JDK 21, Node.js 22 이상.

```bash
test -e .env || cp .env.example .env   # 최초 1회, 필요한 값 지정
./scripts/dev-start.sh                  # DB·backend·frontend 실행
./scripts/dev-start.sh --restart-backend
./scripts/dev-stop.sh
```

Windows PowerShell은 `.\scripts\dev-start.ps1`, `.\scripts\dev-stop.ps1`을 사용합니다.

| 주소 | 용도 |
|---|---|
| http://localhost:3000 | 화면 |
| http://localhost:8080 | API |

DB 스키마는 Flyway가 관리하며 새 DB에는 기본 농장 구조(15개 동, 45개 배드, 90개 구역)가 생성됩니다. 프로세스를 따로 실행하는 방법과 환경 변수는 [배포 및 운영](docs/07-deployment.md#1-로컬-실행)을 따릅니다.

## 검증

```bash
cd backend && ./gradlew test     # 백엔드
cd frontend && npm run check     # 프론트엔드
```

PR마다 GitHub Actions가 프론트 검사, 백엔드 테스트, PostgreSQL E2E·벤치마크, API 계약 drift를 실행합니다.

## 배포

release tag를 달면 이미지를 GHCR에 발행하고 배포 PR이 자동으로 열립니다. 배포 PR을 머지한 뒤 Argo CD에서 Sync합니다. 절차는 [버전과 릴리스](docs/07-deployment.md#버전과-릴리스)를 따릅니다.

## 관련 저장소

- [slip-image-processor](https://github.com/sjw-space/slip-image-processor): 전표 이미지 보정 코어의 개발·검증 저장소. 최신 코드는 이 저장소의 `backend/modules/slip-image-core`
- fax-backup (비공개): 수신 팩스 원본 백업과 경매 결과 팩스 OCR
- home-infra (비공개): k3s 클러스터, 스토리지, 모니터링, Argo CD
