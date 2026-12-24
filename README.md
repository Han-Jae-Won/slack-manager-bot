# 슬랙 AI 비서 관리자 봇 셋팅 가이드

`#비서-명령`에 쓴 명령을 담당 비서 채널로 옮기고, 비서가 단 결과를 원래 명령 스레드로 다시 알려주는 봇입니다.
처음 한 번은 PC에서 하는 게 편하고(약 20분), 셋팅 후에는 휴대폰 슬랙만으로 씁니다.

---

## 1. 채널 4개 만들기 (슬랙 앱)

`#비서-명령`, `#비서-muse`, `#비서-피클`, `#비서-duet`을 만듭니다. 공개 채널을 권장합니다.

각 채널의 **채널 ID**를 메모해 두세요. 채널 이름 누르기 → 맨 아래 `채널 ID` (C로 시작하는 문자열).

## 2. 슬랙 앱에 권한 주기 (api.slack.com/apps → 기존 앱 선택)

1. **OAuth & Permissions → Bot Token Scopes**에 추가
   - `chat:write` (글 쓰기)
   - `channels:history` (공개 채널 글 읽기)
   - `groups:history` (비공개 채널을 쓴다면)
2. 위쪽 **Install to Workspace** (또는 Reinstall) 클릭
3. 나오는 **Bot User OAuth Token** (`xoxb-`로 시작) 복사
4. **Basic Information → Signing Secret** 복사

## 3. Vercel에 올리기

1. 이 폴더(`slack-manager-bot`)를 GitHub 저장소로 올립니다.
2. Vercel → **Add New → Project** → 그 저장소 선택
3. **Environment Variables**에 아래 6개 입력 후 Deploy

| 이름 | 값 |
|---|---|
| `SLACK_BOT_TOKEN` | 2단계의 `xoxb-...` |
| `SLACK_SIGNING_SECRET` | 2단계의 Signing Secret |
| `COMMAND_CHANNEL_ID` | `#비서-명령` 채널 ID |
| `CHANNEL_MUSE_ID` | `#비서-muse` 채널 ID |
| `CHANNEL_PICKLE_ID` | `#비서-피클` 채널 ID |
| `CHANNEL_DUET_ID` | `#비서-duet` 채널 ID |

배포가 끝나면 주소(예: `https://slack-manager-bot.vercel.app`)를 복사합니다.

## 4. 슬랙과 봇 연결 (api.slack.com/apps)

1. **Event Subscriptions** → Enable 켜기
2. **Request URL**에 `https://<배포주소>/api/slack/events` 입력 → `Verified` 표시 확인
3. **Subscribe to bot events**에 `message.channels` 추가 (비공개 채널이면 `message.groups`도)
4. Save → 위쪽 안내가 나오면 **Reinstall**

## 5. 봇을 채널에 초대

4개 채널 각각에서 `/invite @봇이름` 입력.

## 6. 테스트

`#비서-명령`에 `내일 저녁 7시 강남 식당 예약해줘` 입력
→ 스레드에 "피클 앱에서 직접 시켜주세요" 안내 답글
→ `#비서-피클`에 "📨 새 요청" 글이 생김
→ 그 글에 아무 답글을 직접 달아보면 `#비서-명령` 스레드에 "✅ 피클 답변"으로 돌아옵니다.

## 6-1. (선택) 요청을 내 이름으로 올리기

Duet처럼 봇이 쓴 글에는 반응하지 않는 비서가 있으면, 요청글을 사용자 본인 이름으로 올리게 할 수 있습니다.

1. 슬랙 앱 **OAuth & Permissions → User Token Scopes**에 `chat:write` 추가
2. **Reinstall to Workspace** → 허용
3. 나오는 **User OAuth Token** (`xoxp-`로 시작) 복사
4. Vercel 환경변수 `SLACK_USER_TOKEN`에 넣고 재배포

## 7. 각 비서에게 한 번만 지시하기 (각 비서 앱에서)

슬랙 커넥터를 연결한 뒤 아래 문장을 보냅니다. (채널 이름만 바꿔서)

> 슬랙 `#비서-피클` 채널을 자주 확인해줘. "📨 새 요청"으로 시작하는 글이 새로 올라오면 그 내용대로 처리하고, 결과를 그 글의 스레드 답글로 달아줘. 처리 전에 확인이 필요하면 스레드 답글로 물어봐줘.

---

## 지금 역할

| 담당 | 하는 일 |
|---|---|
| Claude (`#비서-duet`) | 메일, 일정, 요약, 아이디어, 그 밖의 모든 일 |
| 피클 (`#비서-피클`) | 전화, 예약, 주문. 슬랙에는 기록만 남으니 **피클 앱에서 직접** 시켜야 합니다. |
| Muse | 쉬는 중. Muse로 갈 명령은 Claude가 대신 받습니다. |

## 사용법

- 그냥 쓰기: `다음 주 회의 일정 정리해줘` → 키워드로 자동 분기
- 비서 지정: `피클 내일 미용실 예약해줘`, `클로드 여행 아이디어 줘` → 이름을 앞에 쓰면 그 비서로 바로
- `뮤즈`를 앞에 써도 지금은 Claude에게 가고, 답글에 "Muse는 쉬는 중이라 대신"이라고 나옵니다.
- 키워드가 안 맞으면 기본 담당(Claude Duet)에게 갑니다.

## 역할 바꾸기

`routes.js`의 `keywords`(분기 단어), `names`(직접 지정 이름), `DEFAULT_ASSISTANT`(기본 담당)를 고치고 다시 배포하면 됩니다.
Muse를 다시 쓰려면 Muse의 `paused: true` 줄만 지우면 됩니다.

## 알아둘 점

- 비서가 스스로 슬랙을 확인하고 답글을 다는지는 각 앱의 기능에 달려 있습니다. 안 되는 비서는 앱 알림을 보고 직접 시키는 방식으로 대체해야 합니다.
- Meta Muse는 현재 한국 정식 출시 전입니다.
