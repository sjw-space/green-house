# 휴대폰 화면 점검 결과와 개선 계획

2026-12-23에 스테이징을 휴대폰 폭으로 열어 조회 화면과 등록 화면을 점검한 결과다. 문제 95건과 고치는 순서를 정리했으며, **아직 하나도 고치지 않았다.** 고친 항목은 표에서 지우고, 모두 끝나면 이 문서를 `docs/archive/plans/`로 옮긴다.

휴대폰 화면의 구현 기준은 [아키텍처의 `휴대폰 화면`](../04-architecture.md)을 따른다.

## 점검 조건

- 대상: `feature/mobile-layout`의 `7a0e146b`. 이후 커밋 `84e6a49c`(작업 상세 배경), `e4a084e6`(거래처 수정 취소)은 점검한 버전에 없다.
- 폭: 390×844가 기본이다. 주요 화면은 360×740, 큰 글자(설정의 가장 큰 배율 120%), PC 1440도 봤다. 화면마다 본 폭은 원본 보고서에 있다.
- 저장·삭제·전송은 실행하지 않았다. 데이터가 없는 상태는 브라우저 안에서 응답만 바꿔 확인했고, 표에 `가짜 응답`으로 적었다.

### 표 읽는 법

- ID는 원본 보고서의 번호다. `B1`은 `reports/B.md`의 1번이고, 번호가 없는 E는 표의 위에서부터 센다. 원인이 같은 항목은 한 줄로 묶었다.
- `✔`는 보고된 뒤 코드와 스크린샷으로 다시 확인한 항목이다. 표시가 없으면 고치기 전에 먼저 재현한다.
- 원인 경로는 `frontend/src/` 기준이다. 줄 번호는 점검 당시 기준이다.
- 폭을 적지 않은 문제는 휴대폰 기본 글자(390)에서 보인다.

### 스크린샷과 원본 보고서

`temp/mobile-audit-20261223/`의 `shots/`(96장)와 `reports/`(A~F)에 있다. 운영 데이터가 찍혀 있어 **git에 올리지 않으며**, 아래 스크린샷 링크는 점검한 PC의 작업 폴더에서만 열린다. 공개된 곳에 첨부하지 않는다.

같은 폴더의 `lib.mjs`는 점검에 쓴 도구다. 휴대폰 폭으로 화면을 열어 스크린샷을 찍고 잘림·줄바꿈·겹침 후보를 찾으며, 저장 요청은 막는다. 접속 주소는 `BASE_URL`, 로그인 세션 파일은 `STATE`로 넘긴다.

### 바꾸지 않기로 한 것

- 상세 화면 위의 `‹ 목록` 줄은 지금 모양을 유지한다. 뒤로가기를 제목 줄로 옮기는 안은 만들어 본 뒤 되돌렸다.
- PC 화면은 바꾸지 않는다. 공통 부품을 고치면 PC에서도 확인한다.

## 진행 순서

| 단계 | 범위 | 이유 |
|---|---|---|
| 1차 | 잘못된 정보·동작, 여러 화면의 공통 원인 | 잘못 읽을 수 있는 문제이고, 공통 원인을 먼저 고치면 화면별 작업이 준다 |
| 2차 | 작업 등록·결과 입력·대상 선택 | 부분 수정보다 휴대폰 전체 화면으로 다시 짜는 편이 낫다. 화면 구성을 먼저 합의한다 |
| 3차 | 나머지 화면별 문제 | 심각도가 높은 것부터 고친다 |

세 단계가 같은 공통 부품을 고치므로 동시에 하지 않고 차례로 진행한다.

## 1차: 잘못된 정보와 공통 원인

### 잘못된 정보·동작

| ID | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|
| B1 ✔ | 난 묶음 관리의 목록·상세 시트에서 시작 칸이 배치도보다 1 작다. 없는 `0칸`도 나온다 | `features/orchid-management/ui/mobile/MobileOrchidManagement.tsx:257` `placeLabel`이 0부터 세는 값을 그대로 표시 | 배치도가 쓰는 `formatCellRange` 사용 | [목록](../../temp/mobile-audit-20261223/shots/B_og_list.png), [배치도](../../temp/mobile-audit-20261223/shots/B_og_390.png) |
| B2 ✔ | 같은 목록에 좌측·우측이 없어 같은 줄이 두 번 나온 것처럼 보인다 | 같은 `placeLabel` | `bedZoneName` 추가 | [목록](../../temp/mobile-audit-20261223/shots/B_og_list.png) |
| B3 ✔ | 농장 현황의 최근 작업이 작업이 있어도 항상 `기록 없음`이다. PC도 같다 | `features/farm-status/ui/components/StatusPanels.tsx:288` 고정 문구. 백엔드 `FarmStatusService.java:74`도 `null` 고정 | 1차에서는 칸을 숨긴다. 실제 값 연결은 별도 백엔드 작업 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_recent.png) |
| B5 | 농장 현황을 두 손가락으로 확대하면 다른 동을 보고 있어도 제목이 `1동`이다 | `features/farm-status/ui/mobile/MobileFarmStatus.tsx:146`이 선택된 동(기본 1동)을 표시 | 동을 고르기 전에는 제목을 숨기거나 화면 가운데 동을 표시 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_pinch_norm.png) |
| B6 ✔ | 배치도를 옆으로 밀면 다이가 넘어가면서 손이 닿은 묶음의 상세 시트가 열린다 | `features/orchid-management/ui/components/OrchidGroupBlock.tsx:63` `handlePointerUp`. `BedZoneBlock.tsx`도 같은 구조 | click만 쓰거나 이동 거리를 검사 | [보기](../../temp/mobile-audit-20261223/shots/B_og_swipe.png) |
| F3 | 배치 칸 선택에서 시작 칸을 지우면 바로 1로 돌아와 원하는 칸을 숫자로 넣기 어렵다. PC도 같을 것으로 추정 | `entities/farm/ui/FarmPlacementPicker.tsx:138` | 입력 중에는 글자를 그대로 두고 칸을 벗어날 때 보정 | [보기](../../temp/mobile-audit-20261223/shots/F_ic_pick2_390.png) |
| F5 | 새 품종의 속을 치고 `추가`를 누르지 않은 채 다음 칸으로 가면 글자가 사라진다. PC도 같을 것으로 추정 | `features/inventory/ui/common/VarietyCreatableFields.tsx:49,62` | 칸을 벗어날 때 값으로 확정 | [보기](../../temp/mobile-audit-20261223/shots/F_v_type2_390.png) |
| F6 | 입고 검색칸은 `품종명, 위치`라고 안내하지만 위치로는 찾지 못한다. PC도 같을 것으로 추정 | `features/inventory`의 `InboundFilters.tsx:66`, `inventoryQueryOptions.ts:78` | 문구를 `품종명`으로 변경. 위치 검색은 별도 백엔드 작업 | [보기](../../temp/mobile-audit-20261223/shots/F_in_search3_390.png) |
| D7 | 전표의 품종·거래처 칸에 글자만 치고 벗어나면 선택된 것처럼 남는다. PC도 같을 것으로 추정 | `SalesRecordedVarietySelect.tsx:129`, `BusinessPartnerSelect.tsx:150` | 칸을 벗어나면 검색어를 지운다 | [보기](../../temp/mobile-audit-20261223/shots/D_kw_390.png) |

### 여러 화면의 공통 원인

| ID | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|
| D5·E1·F1 ✔ | 상세 머리글의 상태 배지와 날짜가 `⋯` 단추에 가린다. 전표(큰 글자나 더 긴 이름), 경매 품목, 입고, 거래처에서 확인 | `shared/ui/DetailCard.tsx:74`의 `max-w-[65%]`, `:477`의 단추 영역 폭 | 단추 폭을 먼저 확보하고 제목이 줄게 한다. 좁으면 배지를 다음 줄로 | [경매](../../temp/mobile-audit-20261223/shots/E_long_390.png), [전표](../../temp/mobile-audit-20261223/shots/D_y1_390L.png), [입고](../../temp/mobile-audit-20261223/shots/F_in_pend7_390.png) |
| B15·C9 ✔ | 대화상자의 제목과 설명이 옆으로 나란해 제목이 2~4줄로 쪼개진다 | `WorkOperationRegistrationDialog.tsx:137`, `StructureChangeExecutionDialog.tsx:113`, `PottingWorkRecordDialog.tsx:107`, `FarmPlacementPicker.tsx:209` | 휴대폰에서 설명을 제목 아래로. 닫기 단추는 40px 이상 | [작업 등록](../../temp/mobile-audit-20261223/shots/C_x1.png), [위치 선택](../../temp/mobile-audit-20261223/shots/F_in_pick_390.png) |
| C15·E10 ✔ | 단어 중간에서 줄이 바뀌고(`있습니/다`) 수량과 단위가 갈라진다 | `word-break: keep-all`이 없음 | 전역에 적용하고 수량·단위·날짜는 줄바꿈 금지. 긴 영문·숫자가 넘치지 않는지 확인 | [작업](../../temp/mobile-audit-20261223/shots/C_rep_390_rm.png), [경매](../../temp/mobile-audit-20261223/shots/E_d592_390_0.png) |
| A4 ✔ | 링크·단추에 준 `min-h-*`가 앱 전체에서 무시된다. PC도 같다 | `app/globals.css:162-164`의 `a, button { min-height: 20px }`가 레이어 밖에 있음 | `@layer base`로 옮긴다. 단추 높이가 바뀌므로 PC도 확인 | [적용한 모습](../../temp/mobile-audit-20261223/shots/A_dash_minh_fixed.png) |
| C6 ✔ | 작업 목록이 화면보다 넓어져 오른쪽 단추가 잘린다(360·큰 글자). `TabSplit`을 쓰는 다른 목록도 그럴 수 있다(추정) | `shared/ui/TabLayout.tsx:63,110`에 휴대폰 열 정의가 없음 | `grid-cols-[minmax(0,1fr)]` 추가 | [보기](../../temp/mobile-audit-20261223/shots/C_l_390L_m.png) |
| A10 | 입력 글자가 14px이라 iPhone에서 누르면 화면이 확대될 수 있다(실기기 미확인). 작업 유형 외에 검색·필터·폼 대부분이 같다 | `shared/ui/primitives/input.tsx:6`, `FilterControls.tsx` | 1024px 미만에서 16px | [보기](../../temp/mobile-audit-20261223/shots/A_swt_390_1.png) |

## 2차: 작업 등록과 대상 선택

작업 등록은 바깥 여백, 대화상자, 흰 상자의 테두리가 겹쳐 390px 중 입력칸이 284px이다. 농약 기록은 731px 창에서 1,770px를 내려야 저장 단추가 나온다. 제안하는 방향은 다음과 같다.

- 휴대폰에서는 전체 화면으로 열고 저장 단추와 오류 문구를 아래에 고정한다.
- 유형, 대상, 날짜·메모 순으로 나누고 고른 유형은 한 줄로 접는다.
- 칸 선택 창도 전체 화면으로 열고, 처음에는 아무 칸도 고르지 않은 상태로 시작한다.

경로를 줄인 파일은 `features/work-record/` 아래에 있다.

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| C1 ✔ | 높음 | 두 품종 이상을 고르면 결과 입력 창에서 둘째 품종 단추가 거의 안 보인다. 저장이 비활성인 이유를 알 수 없어 진행이 막힌다 | `StructureChangeExecutionDialog.tsx:222`, `WorkRecordVarietyNavigation.tsx:64`, `PottingWorkRecordDialog.tsx:182` | 품종 줄을 전체 폭으로 분리(`1/2 품종`)하고 완료하면 다음 품종으로 이동 | [보기](../../temp/mobile-audit-20261223/shots/C_done_m.png) |
| C2 ✔ | 높음 | 오류 문구가 스크롤 맨 아래에 생겨 단추를 눌러도 반응이 없는 것처럼 보인다 | `StructureChangeExecutionDialog.tsx:215`, `entities/farm/ui/PottingExecutionForm.tsx` | 고정된 아래 영역에 표시하고 빈 칸을 알려준다 | [보기](../../temp/mobile-audit-20261223/shots/C_mov2_390_m.png) |
| C3 ✔ | 높음 | 작업 대상 목록에서 품종명이 잘리고 동 번호가 없다. 동 번호는 PC에도 없다. 상자 안에서 따로 스크롤된다 | `WorkOperationTargetPreview.tsx:15,32,36` | 품종·수량과 `1동 1다이 좌측`을 두 줄로 | [품종](../../temp/mobile-audit-20261223/shots/C_x1.png), [농장 전체](../../temp/mobile-audit-20261223/shots/C_farm.png) |
| C4 | 높음 | 여러 품종을 골라도 제목에 첫 품종만 나온다. 년생이 없으면 `-년생`으로 나온다. PC도 같다 | `model/registration/workOperationRegistration.ts:119,172` | `외 1품종` 표시, 빈 년생은 생략 | [보기](../../temp/mobile-audit-20261223/shots/C_gen_390_m.png) |
| C5 ✔ | 높음 | 진행 중·계획 작업의 대상 탭에서 단추 3개에 밀려 이름이 잘리고 위치가 6줄로 쪼개진다(가짜 응답) | `WorkOperationTargetsTab.tsx:117` | 단추를 이름 아래 전체 폭 줄로, 높이 40px 이상 | [보기](../../temp/mobile-audit-20261223/shots/C_f_gen_390_m.png) |
| C13·D3 ✔ | 높음 | 난 묶음을 검색해도 결과가 없는 빈 다이가 보여 검색이 안 된 것 같다. `<` `>`도 결과가 없는 동으로 간다. 전표의 난 묶음 선택도 같은 부품이다 | `entities/farm/ui/FarmGroupSelectionDialog.tsx:105-110`, `FarmSelectionBedCarousel.tsx:133,146,194` | 결과가 있는 첫 다이로 이동하거나 검색 중에는 결과 목록을 표시. `1/3 다이` 표시 추가 | [전표](../../temp/mobile-audit-20261223/shots/D_g3_390.png), [작업](../../temp/mobile-audit-20261223/shots/C_x4.png) |
| B16·C10·F4 | 중간 | 칸 선택 창에서 배치도가 화면의 절반 이하다. 열자마자 첫 칸이 선택돼 빨간 `겹칩니다` 문구가 뜬다. 칸 높이 20px, 다이를 옮기는 단추 없음 | `FarmPlacementPicker.tsx:127-136,204,228`, `FarmPlacementBedCarousel.tsx:349,356` | 전체 화면, 원래 다이에서 시작, 고르기 전에는 경고 숨김, 칸 32px 이상 | [작업](../../temp/mobile-audit-20261223/shots/C_mov2_390_pm.png), [자리 이동](../../temp/mobile-audit-20261223/shots/B_mv_pick.png) |
| C14 | 중간 | 대상을 고른 뒤 작업 유형을 바꾸면 안내 없이 대상이 초기화된다. PC도 같다(코드로 확인) | `useWorkOperationRegistration.ts:205` | 대상 종류가 같으면 유지 | [보기](../../temp/mobile-audit-20261223/shots/C_x3.png) |
| D10 | 중간 | 난 묶음 선택 배치도에서 수량이 잘린다. 글자 10px, 체크 상자 16px | `FarmSelectionBedCarousel.tsx:331,339,390` | 이름과 수량을 두 줄로, 글자 12px 이상, 누르는 영역 40px | [보기](../../temp/mobile-audit-20261223/shots/D_g1_390.png) |
| D17 | 낮음 | 같은 자리를 `다이`와 `배드`로 다르게 부르고 천 단위 쉼표가 섞여 있다 | `FarmSelectionBedCarousel.tsx`, `FarmGroupSelectionDialog.tsx` | 용어와 숫자 표기 통일 | [보기](../../temp/mobile-audit-20261223/shots/D_g2_390.png) |
| C16 | 낮음 | `이번 실행 원본`의 체크 상자가 혼자 한 줄을 차지한다 | `StructureChangeSourceFields.tsx:56` | 휴대폰에서도 두 칸 배치 | [보기](../../temp/mobile-audit-20261223/shots/C_rep_390_rm.png) |
| F13 | 낮음 | 포트 작업 창의 닫기 단추가 안내 상자와 겹치고 결과 상자만 검은 테두리다 | `InboundDialogs.tsx:415`, `PottingExecutionForm.tsx:249,262` | 여백과 테두리 색 지정, 단추 40px | [보기](../../temp/mobile-audit-20261223/shots/F_in_pot_390.png) |

함께 다듬을 것: `작업 대상 확인`은 `대상 선택`으로, 닫기 확인 창의 `취소 / 닫기`는 `계속 작성 / 버리고 닫기`로, 자리 이동의 `기록 저장`은 다음 입력 창을 여는 단추이므로 `다음`으로 바꾼다. 등록 창과 결과 입력 창에서 두 번 받는 작업일·작업자도 줄인다.

## 3차: 화면별 문제

### 대시보드·알림·설정·로그인

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| A1 ✔ | 높음 | 알림이 약 10건을 넘으면 나머지가 잘리고 스크롤도 안 된다(가짜 응답). PC도 같다. 30건 이후를 볼 `더 보기`도 없다 | `features/notifications/ui/NotificationListPage.tsx:28` | `shrink-0` 추가 후 `더 보기` 추가(API는 `page`를 받는다) | [보기](../../temp/mobile-audit-20261223/shots/A_noti30_360.png) |
| A2 | 높음 | 총 수량과 이번 달 판매 금액의 끝이 잘린다(360·큰 글자) | `DashboardPanel.tsx:68`, `FarmStatusPanel.tsx:36` | 총 수량은 두 칸 폭, 금액은 한 줄 전체 | [수량](../../temp/mobile-audit-20261223/shots/A_dash_360_1.png), [금액](../../temp/mobile-audit-20261223/shots/A_dash_360_2.png) |
| A3 | 높음 | 미입금 전체 금액이 중간에서 잘린다 | `SalesPanel.tsx:30`, `DashboardPanel.tsx:64` | 금액을 값 줄로 옮기고 건수를 보조로 | [보기](../../temp/mobile-audit-20261223/shots/A_dash_390_2.png) |
| A5 | 중간 | 알림 상세에서 배지가 출하 수량을 덮는다(360 큰 글자, 가짜 응답) | `NotificationDetailPage.tsx:186` | 줄바꿈 허용 | [보기](../../temp/mobile-audit-20261223/shots/A_notid4_360L.png) |
| A6 | 중간 | 알림 상세에서 긴 품종명 끝의 등급이 잘린다(가짜 응답) | `NotificationDetailPage.tsx:176` | 두 줄까지 허용 | [보기](../../temp/mobile-audit-20261223/shots/A_notid_fake_390_1.png) |
| A7 | 중간 | 최근 작업 표의 날짜와 머리글이 두 줄로 쪼개진다 | `WorkPanel.tsx:48,80`, `DashboardPanel.tsx` | 날짜 줄바꿈 금지, 요약은 제목 아래로 | [보기](../../temp/mobile-audit-20261223/shots/A_dash_390_3.png) |
| A8 | 중간 | 동별 현황의 `주의 0`, `이상 0`이 두 줄로 쪼개진다(360·큰 글자) | `FarmStatusPanel.tsx:115` | 줄바꿈 금지 또는 0이면 숨김 | [보기](../../temp/mobile-audit-20261223/shots/A_dash_360_2.png) |
| A9 | 중간 | 경매 매칭 규칙의 메모 줄임말에서 `읽을 품종`이 잘린다 | `features/settings/ui/auction-rules/`의 줄 편집기(줄은 미확인) | 휴대폰은 칸을 한 줄 전체로 | [보기](../../temp/mobile-audit-20261223/shots/A_sam_h1_2.png) |
| A11 | 낮음 | 경매 매칭 규칙의 저장 줄 아래 틈으로 뒤 내용이 비친다 | `AuctionMatchingRulesSection.tsx:277` | `max-lg:-bottom-3` | [보기](../../temp/mobile-audit-20261223/shots/A_sam_h2_1.png) |
| A12 | 낮음 | 작업 유형 설명이 배지에 밀려 6줄이 된다(360 큰 글자) | `WorkTypeSettingsSection.tsx:39,293` | 배지는 제목 옆, 설명은 전체 폭 | [보기](../../temp/mobile-audit-20261223/shots/A_swt_end_360L.png) |
| A13·D12 | 낮음~중간 | 연결이 끊기면 로그인과 사진 등록에 영어 `Failed to fetch`가 나온다(요청을 막아 재현) | `LoginPage.tsx:33-36`, `useSalesSlipPhotoRegistration.ts:568` | 한국어 안내로 변환 | [로그인](../../temp/mobile-audit-20261223/shots/A_login_err_390.png), [사진 등록](../../temp/mobile-audit-20261223/shots/D_ph1_390.png) |

### 농장 현황·난 묶음 관리

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| B4 ✔ | 높음 | 실제 배치에서 동 이름과 묶음 수가 겹쳐 읽을 수 없고, 동을 눌러도 다이를 고를 만큼 커지지 않는다 | `LeafletFarmMap.tsx` `focusHouse`의 확대값이 `BED_VISIBLE_ZOOM`에 못 미침(추정), `FarmHouseFeature.tsx:97` | 동을 고르면 `BED_VISIBLE_ZOOM` 이상으로 확대, 전체 보기에서는 동 번호만 | [전체](../../temp/mobile-audit-20261223/shots/B_fs_actual.png), [누른 뒤](../../temp/mobile-audit-20261223/shots/B_fs_actual_tap2.png) |
| B7 | 중간 | 첫 화면에서 다이별 배지가 겹치고 동 합계가 이름표에 가린다. PC도 일부 같다 | `FarmHouseFeature.tsx:147,158,276` | 전체 보기에서는 합계를 동 이름과 합친다 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_390.png) |
| B8 | 중간 | 묶음이 많은 다이에서 규격·칸 줄이 잘린다(다중 선택·360·큰 글자) | `BedZoneBlock.tsx:13`의 590px 고정값 | 실제 높이를 재서 표시 단계 결정 | [보기](../../temp/mobile-audit-20261223/shots/B_og_densebig.png) |
| B9 | 중간 | `PC·태블릿에서 할 수 있습니다`라고 하지만 820px 태블릿도 휴대폰 화면이다 | `MobileOrchidManagement.tsx:424,609` | `PC나 가로로 눕힌 태블릿`으로 변경 | [보기](../../temp/mobile-audit-20261223/shots/B_og_tablet820.png) |
| B10 | 중간 | 배치도에 색상 구별·눈금 조작이 없다. PC에서 켠 색상을 끌 수 없다 | `MobileOrchidManagement.tsx` `BedMap` | 농장 현황과 같은 `보기` 시트 추가 | [보기](../../temp/mobile-audit-20261223/shots/B_og_color.png) |
| B11 | 중간 | 농장 현황을 새로고침하면 선택이 풀리고, 뒤로가기를 누르면 이전 메뉴로 나간다 | `useFarmStatusMap.ts`의 `useState` | 선택과 보기 설정을 URL에 저장 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_reload.png) |
| B12 | 중간 | 동 목록에서 묶음을 보고 `‹ 목록`을 누르면 동이 아니라 구역 목록으로 돌아간다 | `useFarmStatusMap.ts` `handleSelectOrchidGroup` | 이전 목록 유지 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_back.png) |
| B13 | 중간 | 최근 작업을 펼치면 묶음 목록이 거의 안 보인다 | `StatusPanels.tsx` | B3에서 칸을 숨기면 함께 사라진다. 다시 보일 때는 패널 전체를 스크롤 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_recent.png) |
| B14 | 중간 | `배치도 / 목록` 전환 단추의 글자가 갈라져 테두리를 넘는다(큰 글자) | `MobileOrchidManagement.tsx:134` | 줄바꿈 금지, 좌우 여백 축소 | [보기](../../temp/mobile-audit-20261223/shots/B_og_listbig.png) |
| B17 | 낮음 | 배치 규격에 `TRAY_15` 같은 코드가 나온다. PC도 같다 | `StatusPanels.tsx:134` | 다른 화면과 같은 한글 이름 | [보기](../../temp/mobile-audit-20261223/shots/B_fs_search_sel.png) |
| B18 | 낮음 | 배치도의 상태 점이 찌그러지고 병해충이 주의와 같은 색이다(가짜 응답) | `OrchidGroupBlock.tsx:111,129,145` | `shrink-0` 추가, 병해충은 빨강 | [보기](../../temp/mobile-audit-20261223/shots/B_fake_map.png) |
| B19 | 낮음 | 긴 품종명이 상세 시트 제목에서도 잘린다(큰 글자) | `MobileOrchidManagement.tsx` `OrchidGroupSheet` | 두 줄 허용 | [보기](../../temp/mobile-audit-20261223/shots/B_og_sheetbig.png) |

실사 수량 조정, 일괄 보정·삭제, 묶음의 전체 작업 이력, 농장 전체 난 묶음 검색은 휴대폰에 없고 안내도 없다. 지원하지 않는다면 PC에서 할 수 있다고 안내한다. 농장 현황의 `관리에서 수정`도 휴대폰에서는 `관리에서 보기`가 맞다.

### 작업 관리 조회

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| C7 | 중간 | 함께 등록한 작업과 연관 작업을 휴대폰에서 볼 수 없다 | `WorkOperationDataTable.tsx:148` | 상세 개요에 목록, 카드에 작은 배지 | [PC 화면](../../temp/mobile-audit-20261223/shots/C_pc_rel.png) |
| C8 | 중간 | 작업별 정보에 영어 코드와 내부 번호가 그대로 나온다. PC도 같다(코드로 확인) | `WorkOperationDetails.tsx:53,445,448`, `WorkOperationExecutionContent.tsx:127` | 한글 이름으로 바꾸고 내부 번호와 모르는 값은 숨김 | [보기](../../temp/mobile-audit-20261223/shots/C_x5.png) |
| C11 | 중간 | 달력이 700px 고정이라 금·토·일을 보려면 옆으로 밀어야 한다. `+5건`은 눌리지 않는다(PC도 같음) | `WorkOperationCalendarView.tsx:66,163,202` | 날짜별 건수와 고른 날의 목록으로 구성 | [보기](../../temp/mobile-audit-20261223/shots/C_c_390_m.png) |
| C12 | 중간 | 상세 머리글의 날짜가 중간에서 쪼개지고 같은 날짜와 상태가 반복된다 | `WorkOperationResult.tsx:68,137` | 하루짜리는 날짜 하나만, 상태는 배지로만 | [완료](../../temp/mobile-audit-20261223/shots/C_d_rep_390_m.png), [계획](../../temp/mobile-audit-20261223/shots/C_x7.png) |

### 전표 관리

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| D1 ✔ | 높음 | 변경 이력 표의 수량·단가·금액이 붙어 한 숫자로 읽힌다(360·큰 글자) | `DirectSaleChangeActions.tsx:339` | 품목별 두 줄 카드 | [보기](../../temp/mobile-audit-20261223/shots/D_hist_360.png) |
| D2 ✔ | 높음 | 거래처 목록이 저장 줄 뒤로 들어간다. 360에서는 하나도 안 보인다 | `BusinessPartnerSelect.tsx:124,243`, `SalesRecordedVarietySelect.tsx:100`, `SalesSlipCreateForm.tsx:591` | 메뉴의 z-index를 올리고 열 때 칸을 위로 스크롤 | [보기](../../temp/mobile-audit-20261223/shots/D_pmenu_360.png) |
| D4 | 높음 | 품목 금액이 숫자 중간에서 줄이 바뀐다 | `SalesSlipItemEditor.tsx:134` | 한 줄 전체 사용, 줄바꿈 금지 | [보기](../../temp/mobile-audit-20261223/shots/D_amt2_360.png) |
| D6 | 중간 | 인쇄 미리보기가 A5 실제 폭이라 단가·금액이 화면 밖에 있다 | `SalesSlipPrintDialog.tsx:125,167`, `app/globals.css:184` | 미리보기만 축소하고 A5 출력 크기는 유지 | [보기](../../temp/mobile-audit-20261223/shots/D_print_390.png) |
| D8 | 중간 | 거래처가 비어 저장이 비활성인데 이유가 안 보인다 | `SalesSlipCreateForm.tsx:631-633` | 저장 줄에 이유 표시 | [보기](../../temp/mobile-audit-20261223/shots/D_r4_390.png) |
| D9 | 중간 | 가격 조정·반품이 있는 품목에서 수량·단가·금액의 짝을 알기 어렵다(가짜 응답) | `SalesSlipDetail.tsx:153-185` | `수량 × 단가 = 금액`을 구간별 한 줄로 | [보기](../../temp/mobile-audit-20261223/shots/D_x3_390.png) |
| D11 | 중간 | 직접 입력 중 닫으면 확인 없이 내용이 사라진다 | `useSalesSlips.ts:236` | 입력이 있으면 확인 창 | [보기](../../temp/mobile-audit-20261223/shots/D_close_390.png) |
| D14·E7 | 낮음~중간 | 적용된 필터가 한두 개만 보이고 나머지는 가려진다. 다른 목록도 같은 부품을 쓴다 | `shared/ui/ListFilterToolbar.tsx:237,264` | 여러 줄로 감싸고 초기화는 끝에 배치 | [전표](../../temp/mobile-audit-20261223/shots/D_applied_390.png), [경매](../../temp/mobile-audit-20261223/shots/E_lotbadges_390.png) |
| D13 | 낮음 | 사진 영역 선택의 `닫기`가 두 줄로 쪼개진다 | `SalesSlipRegionEditor.tsx:14,57` | 줄바꿈 금지 | [보기](../../temp/mobile-audit-20261223/shots/D_ph3_390.png) |
| D15 | 낮음 | 변경 이력 요약에서 `원`만 다음 줄로 간다 | `DirectSaleChangeActions.tsx:331` | 두 금액을 두 줄로 | [보기](../../temp/mobile-audit-20261223/shots/D_hist_390.png) |
| D16 | 낮음 | 인쇄 전표의 속명이 쪼개진다. 종이 출력도 같은 배치다 | `SalesSlipPrintDialog.tsx:253` | 속명 칸을 넓힘. A5 출력 확인 필요 | [보기](../../temp/mobile-audit-20261223/shots/D_pd_390.png) |

사진으로 등록하는 폼은 사진이 맨 위에만 있어 품목을 넣는 동안 볼 수 없다. 사진을 작게 고정하거나 `사진 보기` 단추를 둔다.

### 경매 관리·경매 결과

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| E2 | 높음 | 결과 상세의 판매금액이 잘린다(큰 글자) | `MobileCollectedAuctionDetail.tsx:123,165` | 한 줄 전체 사용 | [보기](../../temp/mobile-audit-20261223/shots/E_rr1116_360b.png) |
| E3 | 중간 | `원본` 탭이 화면 밖에 있어 있는지 알 수 없다 | `MobileCollectedAuctionDetail.tsx:182` | 요약 옆 단추로 옮김 | [보기](../../temp/mobile-audit-20261223/shots/E_ryj_360_0.png) |
| E4 | 중간 | 건수가 0인 탭에서는 원본을 열 수 없다. PC도 같을 것으로 추정 | `MobileCollectedAuctionDetail.tsx:202`, `CollectedAuctionDetailPanel.tsx:212` | 원본 목록을 탭과 무관하게 유지 | [보기](../../temp/mobile-audit-20261223/shots/E_r1116_empty.png) |
| E5 | 중간 | 출하 품목 연결에 `추천 품목` 제목이 없고 등급이 잘린다(가짜 응답) | `CollectedAuctionReview.tsx:476` | 제목 추가, 등급은 둘째 줄 | [보기](../../temp/mobile-audit-20261223/shots/E_fksheet_390_0.png) |
| E6 | 중간 | 카드에서 매칭 창을 열면 추천 품목 위치로 가지 않는다(가짜 응답) | `MobileCollectedAuctionDetail.tsx:279` | 후보를 불러온 뒤 추천 품목으로 스크롤 | [보기](../../temp/mobile-audit-20261223/shots/E_card_match_390.png) |
| E8 | 중간 | 유찰 확인·검토 닫기·농장 반환 단추 높이가 26~28px이다 | `AuctionLotDetail.tsx:328`, `AuctionLotReviewPanel.tsx:75`, `AuctionFarmReturnDialog.tsx` | 40px 이상 | [보기](../../temp/mobile-audit-20261223/shots/E_d592_390_0.png) |
| E9 | 낮음 | 목록 카드의 `반환`이 쪼개진다(360 큰 글자) | `AuctionLotList.tsx:166-168` | 항목마다 줄바꿈 금지 | [보기](../../temp/mobile-audit-20261223/shots/E_lots_360b.png) |
| E11 | 낮음 | 연결이 끝난 행에 `–`만 나온다 | `CollectedAuctionReview.tsx:476` | 값이 없으면 숨김 | [보기](../../temp/mobile-audit-20261223/shots/E_r1116_sheet.png) |
| E12 | 낮음 | 원본 보기에 내부 파일 이름이 나온다 | `CollectedAuctionSourcePanel.tsx:85,93` | `결과지 1`로 표시 | [보기](../../temp/mobile-audit-20261223/shots/E_r1116_src.png) |
| E13 | 낮음 | 도착 취소 문장 사이에 띄어쓰기가 없다(가짜 응답) | `AuctionFollowUpDialog.tsx:166-167` | 공백 추가 | [보기](../../temp/mobile-audit-20261223/shots/E_arrcancel_390_0.png) |
| E14 | 낮음 | 도착 등록의 메모 이름표가 위 칸에 붙어 있다(가짜 응답) | `SalesReturnArrivalForm.tsx` | 다른 칸과 같은 간격 | [보기](../../temp/mobile-audit-20261223/shots/E_arrival_390_1.png) |

같은 창을 `경매 결과 입력`, `출하 품목 매칭`, `경매 결과 대사`로 부르므로 이름을 하나로 맞춘다.

### 품종·자재·입고·판매 실적

| ID | 심각도 | 증상 | 원인 | 고치는 방법 | 화면 |
|---|---|---|---|---|---|
| F2 | 높음 | 판매 실적의 평균 단가가 잘려 다른 값으로 읽힐 수 있다(360·큰 글자) | `MobileSalesPerformance.tsx:645` | 두 줄로 나눔 | [보기](../../temp/mobile-audit-20261223/shots/F_a_g1_390_x1.2.png) |
| F7 | 중간 | 입고 카드에 단위, 실제 배치 수량, 위치가 없다 | `InboundList.tsx:165` | 배치 수량·예상 수량·위치 표시 | [보기](../../temp/mobile-audit-20261223/shots/F_in_search_390.png) |
| F8 | 중간 | 판매 실적의 행 금액이 만 원 단위로 반올림되고 정확한 값을 볼 곳이 없다 | `MobileSalesPerformance.tsx:713` | 행을 누르면 원 단위 표시 | [보기](../../temp/mobile-audit-20261223/shots/F_a_g1_390.png) |
| F9 | 중간 | 판매 실적의 적용 조건이 잘린다 | `MobileSalesPerformance.tsx:126` | 아래 줄에 조건 배지 | [보기](../../temp/mobile-audit-20261223/shots/F_a_cond_390.png) |
| F10 | 중간 | 긴 품종명이 `…` 없이 끊긴다(가짜 응답) | `VarietyView.tsx:228` | 두 줄 허용 | [보기](../../temp/mobile-audit-20261223/shots/F_v_long_detail_390.png) |
| F11 | 중간 | 상세 수치의 위치와 날짜가 중간에서 쪼개진다(자재는 가짜 응답, 날짜는 큰 글자) | `DetailCard.tsx`의 `DetailStats` | 날짜 줄바꿈 금지, 긴 값은 한 줄 전체 | [보기](../../temp/mobile-audit-20261223/shots/F_in_detail_placed_390_x1.2.png) |
| F12 | 낮음 | 빈 표의 안내 문구가 화면 밖에서 잘린다 | `shared/ui/DataTable.tsx:507` | 보이는 폭 기준으로 가운데 | [보기](../../temp/mobile-audit-20261223/shots/F_in_detail_pending_360.png) |
| F14 | 낮음 | 평균 단가가 7자리 이상이면 잘린다(가짜 응답) | `SalesPerformanceSummary.tsx:19` | 길면 글자 축소 | [보기](../../temp/mobile-audit-20261223/shots/F_a_long_v_390.png) |
| F15 | 낮음 | 월 차트의 월 이름이 불규칙하게 빠진다 | `SalesPerformanceChart.tsx:106` | 숫자만 쓰거나 일정한 간격 | [보기](../../temp/mobile-audit-20261223/shots/F_a_top_390.png) |
| F16 | 낮음 | 12월에는 `최근 12개월`을 눌러도 `올해`가 선택된 채로 보인다 | `salesPerformanceRouteState.ts:142` | 누른 항목을 기억하거나 정의 변경 | [보기](../../temp/mobile-audit-20261223/shots/F_a_12m_390.png) |

### 여유가 있을 때 다듬을 것

- 터치 영역을 40px로 키운다. 검색·필터·페이지 단추 32px, 필터 해제 20px, 대시보드 바로가기 20px, 체크 상자 13~16px이다.
- 상세 안의 난 묶음 표와 대시보드 최근 작업을 카드로 바꾸고, 최근 작업을 누르면 그 작업의 상세로 보낸다.
- 전표 작성 폼의 겹친 테두리(최대 4겹)를 줄인다. 390에서 입력칸이 140px까지 좁아진다.
- 전표 상세의 품목 카드와 작업 유형 카드를 줄인다.
- px로 고정된 글자를 rem으로 바꿔 큰 글자 설정을 따르게 한다. 대시보드는 A2와 함께 해야 한다.

나머지 제안은 원본 보고서의 `개선 제안`에 있다.

## 확인하지 못한 것

- 저장한 뒤의 화면과 오류. 점검 중 저장하지 않았다.
- 사진 판독 후의 입력 폼과 진행 표시.
- 실제 휴대폰의 키보드, 입력칸 확대, 날짜 입력 모양.
- 일시중지된 작업, 주의·이상 상태의 동, 반품 도착 등록·취소(전표), 일부 삭제 확인 창.
- 작업의 관계 그래프 탭. 개발 환경에만 있다.
