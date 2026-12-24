// 비서별 역할 설정. 키워드는 자유롭게 고치세요.
// names: 명령 앞에 붙이면 그 비서로 바로 보내는 이름 (예: "피클 내일 식당 예약해줘")
// keywords: 명령에 들어 있으면 그 비서로 보낼 단어 (1점씩)
// strongKeywords: 더 확실한 단어 (2점씩). "예약 확인 메일 찾아줘"가 예약이 아니라 메일로 가게 한다.
// appOnly: 슬랙 글을 보고 스스로 일하지 못하는 비서. 앱에서 직접 시키라고 안내한다.
// paused: 쉬는 비서. 이 비서로 갈 명령은 기본 담당(DEFAULT_ASSISTANT)이 대신 받는다.
export const ASSISTANTS = [
  {
    id: "pickle",
    label: "피클",
    channelEnv: "CHANNEL_PICKLE_ID",
    names: ["피클", "pickle"],
    appOnly: true,
    keywords: ["예약", "전화", "주문", "카톡", "카카오", "민원", "배달", "기차", "코레일", "구매"],
  },
  {
    id: "duet",
    label: "Claude Duet",
    channelEnv: "CHANNEL_DUET_ID",
    names: ["duet", "듀엣", "claude", "클로드"],
    strongKeywords: ["메일"],
    keywords: ["일정", "캘린더", "문서", "정리", "요약", "보고서", "할 일", "회의", "아이디어"],
  },
  {
    id: "muse",
    label: "Muse",
    channelEnv: "CHANNEL_MUSE_ID",
    names: ["muse", "뮤즈"],
    paused: true,
    keywords: ["인스타", "페이스북", "스레드", "쓰레드", "SNS", "게시물", "여행", "쇼핑"],
  },
];

// 키워드가 하나도 안 맞을 때, 그리고 쉬는 비서 대신 받을 비서
export const DEFAULT_ASSISTANT = "duet";
