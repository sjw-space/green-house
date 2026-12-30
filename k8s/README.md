# k3s 배포 매니페스트

대상 환경:

- mini-pc k3s
- k3s 내장 Traefik Ingress
- mini-pc host PostgreSQL
- 도메인: `https://green-house.sjw-project.site/`

## 파일 구조

```text
k8s/
  base/
    namespace.yaml
    configmap.yaml
    secret.yaml
    postgres-host-service.yaml
    ai-runtime-deployment.yaml
    ai-runtime-service.yaml
    ai-codex-pvc.yaml
    sales-photos-pvc.yaml
    fax-originals-volume.yaml
    backend-deployment.yaml
    backend-service.yaml
    frontend-deployment.yaml
    frontend-service.yaml
    ingress.yaml
    kustomization.yaml
  overlays/
    prod/
      kustomization.yaml
    staging/
      kustomization.yaml
      environment-patches.yaml
      postgres.yaml
    dev/
      kustomization.yaml
      environment-patches.yaml
      fax-ocr-cronjob.yaml
      lan-ingress.yaml
      traefik-lan.yaml
    demo/
      kustomization.yaml
      configmap-patch.yaml
      secret-patch.yaml
      postgres-endpoints-patch.yaml
      network-policy.yaml
```

## 적용 전 수정

- `base/secret.yaml`: 템플릿이다. 운영 Secret은 실제 값으로 직접 생성하며 prod overlay·Argo CD는 다루지 않는다. `ADMIN_PASSWORD`·`WORKER_PASSWORD`가 `change-me`이면 backend가 시작하지 않는다(데모·dev 제외)
- `base/postgres-host-service.yaml`: mini-pc host PostgreSQL IP 확인
- `base/configmap.yaml`: `ACTIVE`로 전환한 DB와 coverage 최소 버전 이상인 `ORCHID_LEDGER_WRITER_VERSION` 확인 (기본 2.0.0, Legacy 모드 제거). `SESSION_COOKIE_SECURE`는 HTTPS 전용 환경의 `true`가 기본이며 HTTP로 접속하는 dev overlay만 `false`로 바꾼다
- `base/ingress.yaml`: TLS secret 이름이 기존 Traefik 설정과 다르면 변경

GHCR private 이미지를 쓰는 경우 같은 namespace에 pull secret을 만든다.

```bash
kubectl -n green-house create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=<github-user> \
  --docker-password=<github-token> \
  --docker-email=<email>
```

## 운영 AI 설정

base에서 AI runtime Deployment·ClusterIP Service·Codex 인증용 PVC를 함께 배포한다. backend는 `http://green-house-ai-runtime:8091`, runtime은 `http://green-house-backend:8080`으로 통신한다. 개발 PC나 host Node 프로세스에 연결하지 않는다.

기존 `base/configmap.yaml`에서 실행기·600초 제한·도구 300회·기본 경매장 ID 3을 관리한다. 공유 키는 `green-house-ai-secret`의 `AI_RUNTIME_SECRET`으로 사전 생성한다. backend는 이 키만, runtime은 필요 시 같은 Secret의 `OPENAI_API_KEY`도 읽는다. frontend에는 인증키를 전달하지 않는다. base의 DB·로그인 Secret 템플릿은 실제 값으로 설정한 뒤 적용한다.

`ai-runtime/Dockerfile`로 발행한 이미지는 prod overlay에서 backend·frontend와 같은 tag로 지정한다. Codex 로그인과 설정은 `/var/lib/greenhouse-codex`의 PVC에 보존한다. 최초 Secret·로그인·재배포 절차는 `docs/07-deployment.md`의 `운영 AI 설정`을 따른다. 데모 overlay에서는 runtime Deployment·Service·PVC·AI 설정·인증키 참조를 모두 제거한다.

## 적용

운영은 `overlays/prod/`를 Argo CD가 수동 Sync한다. 이미지 tag는 릴리스 workflow가 여는 배포 PR로만
바꾸고, `deploy.sh`·`apply-manifests.sh`는 Argo CD가 관리하는 Deployment를 거부한다. prod overlay는
`green-house-secret` 템플릿과 host PostgreSQL `Endpoints`를 렌더링하지 않는다. Argo CD 설치와 등록은
[`sjw-space/home-infra`](https://github.com/sjw-space/home-infra)의 `k3s/argocd/`, 릴리스 절차는
[매니페스트 적용과 이미지 배포](../docs/07-deployment.md#매니페스트-적용과-이미지-배포)를 따른다.

사진과 Codex 설정은 `nfs-csi` PVC를 사용한다.
부트스트랩 시 [NFS CSI와 StorageClass](../docs/07-deployment.md#nfs-동적-볼륨)를 먼저 준비한다.
데모는 기존 이름의 기본 StorageClass 사진 PVC를 사용한다. 이관이 끝난 운영 클러스터에서는
기존 PV/PVC를 `Retain` 정책으로 제거했다. 운영에는 prune을 사용하지 않는다.
[사진 저장소와 Drive 백업](../docs/features/production-photo-backup.md)을 따른다.

ConfigMap의 환경 변수 변경은 실행 중인 Pod에 반영되지 않는다. Sync 후 대상 Deployment를 재시작한다.
난 묶음 Engine cutover처럼 writer mode를 바꾸는 배포는 `docs/07-deployment.md`의 운영 primary cutover runbook에 따라
backend를 먼저 0개로 내린 뒤 진행한다.

base Deployment 이미지 tag는 데모·dev용 `set-by-deploy-script` placeholder다. 데모는 `kubectl apply -k`를
직접 쓰지 않고 실행 중 이미지를 유지하는 스크립트로 적용하며 이미지 교체는 `scripts/deploy/deploy.sh <tag>`만 사용한다.

데모 환경:

```bash
kubectl kustomize k8s/overlays/demo
./scripts/deploy/apply-manifests.sh k8s/overlays/demo
```

데모 적용 전 도메인, PostgreSQL host IP, DB Secret을 반드시 설정한다. 상세 운영 PC
절차는 `docs/features/demo-operations.md`를 따른다.

dev PC의 독립 클러스터에는 `overlays/dev/`를 사용한다. 기존 개발 DB와 Secret이
있는 `green-house-dev`의 배포 절차는 [dev PC K3s 배포](../docs/07-deployment.md#dev-pc-k3s-배포)를 따른다.

release 전 확인용 스테이징은 `overlays/staging/`과 `scripts/staging/deploy.sh`를 사용한다. overlay의 host와
이미지 tag는 자리표시자이므로 직접 `kubectl apply -k` 하지 않는다. 절차는
[스테이징 배포](../docs/07-deployment.md#스테이징-배포)를 따른다.

## 라우팅

- `/api` -> backend
- `/` -> frontend

운영 k3s 설정에서는 `SPRINGDOC_API_DOCS_ENABLED=false`, `SPRINGDOC_SWAGGER_UI_ENABLED=false`로 Swagger/OpenAPI 공개를 막는다.
