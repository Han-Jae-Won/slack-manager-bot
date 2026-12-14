// 비서별 역할 설정. 키워드는 자유롭게 고치세요.
// names: 명령 앞에 붙이면 그 비서로 바로 보내는 이름 (예: "피클 내일 식당 예약해줘")
// keywords: 명령에 들어 있으면 그 비서로 보낼 단어
export const ASSISTANTS = [
  {
    id: "pickle",
    label: "피클",
    channelEnv: "CHANNEL_PICKLE_ID",
    names: ["피클", "pickle"],
    keywords: ["메일", "이메일", "예약", "전화", "주문", "카톡", "카카오", "민원", "배달", "기차", "코레일", "구매"],
  },
  {
    id: "duet",
    label: "Claude Duet",
    channelEnv: "CHANNEL_DUET_ID",
    names: ["duet", "듀엣", "claude", "클로드"],
    keywords: ["일정", "캘린더", "문서", "정리", "요약", "보고서", "할 일", "회의"],
  },
  {
    id: "muse",
    label: "Muse",
    channelEnv: "CHANNEL_MUSE_ID",
    names: ["muse", "뮤즈"],
    keywords: ["인스타", "페이스북", "스레드", "쓰레드", "SNS", "게시물", "여행", "쇼핑", "아이디어"],
  },
];

// 키워드가 하나도 안 맞을 때 받을 비서
export const DEFAULT_ASSISTANT = "duet";
