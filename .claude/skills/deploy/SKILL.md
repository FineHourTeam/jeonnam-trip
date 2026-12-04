---
name: deploy
description: jeonnam-trip 프로덕션 배포. origin/main 끝 커밋을 로컬에서 검증한 뒤 GitHub Actions 배포 워크플로를 수동 실행하고 결과를 확인한다. 사용자가 "배포해줘"라고 할 때만 쓴다.
user-invocable: true
disable-model-invocation: true
allowed-tools: Bash, Read, Grep, Glob
---

# 배포 (/deploy)

2026-12-04 부터 GitHub Actions 는 **배포만** 한다. main 에 push · 병합해도 아무 워크플로가 돌지 않는다.
테스트는 개발할 때 로컬에서 돌리고, 배포는 이 스킬로만 낸다. 스킬을 부른 것 자체가 배포 지시다.
배포 대상은 언제나 **origin/main 끝 커밋**이다(워크플로가 실행 시점의 main 을 체크아웃한다).

배포 워크플로:
- `firebase-hosting-deploy.yml` → `gh workflow run firebase-hosting-deploy.yml --ref main -f confirm=deploy`

## 1. 무엇이 나가는지 확인

```bash
git fetch origin main
LAST=$(gh run list --workflow firebase-hosting-deploy.yml --branch main --status success --limit 1 --json headSha -q '.[0].headSha')
git log --oneline ${LAST:+$LAST..}origin/main
```

나갈 커밋이 없으면 멈추고 "배포할 변경이 없다"고 보고한다.

## 2. 로컬 검증 (origin/main 끝 커밋 그대로)

작업 중인 트리를 건드리지 않게 임시 워크트리에서 돈다.

```bash
git worktree add --detach ../jeonnam-trip-deploy-check origin/main
cd ../jeonnam-trip-deploy-check
```

- CLAUDE.md 에 검증 명령어 목록이 있으면 **그 목록 전체**를 돈다. 없으면 `npm ci && npm run lint --if-present && npm run typecheck --if-present && npm test --if-present -- --run && npm run build`.
- 하나라도 실패하면 **배포하지 않고** 멈춘 뒤 실패 내용을 보고한다.
- 끝나면 `cd - && git worktree remove ../jeonnam-trip-deploy-check --force`.

## 3. 배포 실행

필요한 워크플로만 실행하고(웹만 바뀌었으면 웹만), 실행을 끝까지 지켜본다.

```bash
gh workflow run firebase-hosting-deploy.yml --ref main -f confirm=deploy
sleep 5
RUN=$(gh run list --workflow <실행한 파일> --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch "$RUN" --exit-status
```

## 4. 결과 확인 · 보고

- 잡이 모두 success 인지 본다. 실패하면 `gh run view "$RUN" --log-failed` 를 요약해 보고한다.
- 웹 배포면 운영 주소가 HTTP 200 으로 열리는지 확인한다.
- 보고에는 배포한 커밋 범위, 로컬 검증 결과, 실행 링크를 적는다.
