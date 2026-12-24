// 슬랙 AI 비서 관리자 봇
// #비서-명령에 올라온 명령을 역할에 맞는 비서 채널로 옮기고,
// 비서가 그 채널 스레드에 단 결과를 원래 명령 스레드로 다시 가져온다.
import crypto from "node:crypto";
import { ASSISTANTS, DEFAULT_ASSISTANT } from "../../routes.js";

const SLACK_API = "https://slack.com/api";
const TOKEN = process.env.SLACK_BOT_TOKEN;
// 있으면 비서 채널로 보내는 요청을 사용자 본인 이름으로 올린다 (xoxp- 토큰).
const USER_TOKEN = process.env.SLACK_USER_TOKEN?.trim();
const SIGNING_SECRET = process.env.SLACK_SIGNING_SECRET;
const COMMAND_CHANNEL = process.env.COMMAND_CHANNEL_ID?.trim(); // #비서-명령 채널 ID
const META_TYPE = "assistant_task";
// 요청글 끝에 원래 명령 위치를 적어 둔다. 사용자 토큰으로 올리면 메타데이터가 빠질 수 있어서 쓰는 예비 수단.
const REF_PREFIX = "요청번호 ";
const REF_RE = /요청번호 ([A-Z0-9]+)-(\d+\.\d+)/;

// 쓰기 메서드는 JSON, 읽기 메서드(conversations.*)는 form 형식으로 보낸다.
async function slack(method, body, token = TOKEN) {
  const json = !method.startsWith("conversations.");
  const res = await fetch(`${SLACK_API}/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": json
        ? "application/json; charset=utf-8"
        : "application/x-www-form-urlencoded",
      Authorization: `Bearer ${token}`,
    },
    body: json ? JSON.stringify(body) : new URLSearchParams(body).toString(),
  });
  const data = await res.json();
  if (!data.ok) console.error(`[slack] ${method} 실패:`, data.error);
  return data;
}

let self = null;
async function whoami() {
  if (!self) {
    const r = await slack("auth.test", {});
    if (r.ok) self = { user_id: r.user_id, bot_id: r.bot_id };
  }
  return self || {};
}

function verifySignature(headers, rawBody) {
  const ts = headers.get("x-slack-request-timestamp");
  const sig = headers.get("x-slack-signature");
  if (!ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 60 * 5) return false;
  const mine =
    "v0=" +
    crypto
      .createHmac("sha256", SIGNING_SECRET)
      .update(`v0:${ts}:${rawBody}`)
      .digest("hex");
  const a = Buffer.from(mine);
  const b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 명령 앞에 "@피클", "피클:" 처럼 이름을 붙이면 그 비서로 바로 보낸다.
// 아니면 역할 키워드 점수가 가장 높은 비서로 보낸다.
// 쉬는 비서(paused)의 명령과 키워드는 기본 담당이 대신 받는다.
export function route(text) {
  const t = text.trim();
  const fallback = ASSISTANTS.find((a) => a.id === DEFAULT_ASSISTANT);
  for (const a of ASSISTANTS) {
    for (const name of a.names) {
      const re = new RegExp(`^@?${name}\\s*[:：,]?\\s+`, "i");
      if (!re.test(t)) continue;
      const rest = t.replace(re, "");
      return a.paused
        ? { assistant: fallback, text: rest, by: `${a.label}는 쉬는 중이라 대신` }
        : { assistant: a, text: rest, by: "직접 지정" };
    }
  }
  const hits = (words = []) => words.filter((k) => t.includes(k)).length;
  const scores = new Map();
  for (const a of ASSISTANTS) {
    const owner = a.paused ? fallback : a;
    const score = hits(a.keywords) + hits(a.strongKeywords) * 2;
    scores.set(owner, (scores.get(owner) || 0) + score);
  }
  let best = null;
  let bestScore = 0;
  for (const [a, score] of scores) {
    if (score > bestScore) {
      best = a;
      bestScore = score;
    }
  }
  if (best) return { assistant: best, text: t, by: "역할 키워드" };
  return { assistant: fallback, text: t, by: "기본 담당" };
}

async function handleCommand(ev) {
  const r = route(ev.text || "");
  const target = process.env[r.assistant.channelEnv]?.trim();
  const appHint = r.assistant.appOnly
    ? `\n📱 ${r.assistant.label}은 슬랙 글을 보고 스스로 일하지 못해요. ${r.assistant.label} 앱에서 직접 시켜주세요.`
    : "";
  if (!target) {
    await slack("chat.postMessage", {
      channel: ev.channel,
      thread_ts: ev.ts,
      text: `⚠️ ${r.assistant.label} 채널 ID(${r.assistant.channelEnv})가 설정되지 않았어요.${appHint}`,
    });
    return;
  }
  const posted = await slack("chat.postMessage", {
    channel: target,
    text: `📨 새 요청\n${r.text}\n\n_결과는 이 글의 스레드 답글로 달아주세요._\n${REF_PREFIX}${ev.channel}-${ev.ts}`,
    metadata: {
      event_type: META_TYPE,
      event_payload: { origin_channel: ev.channel, origin_ts: ev.ts },
    },
  }, USER_TOKEN || TOKEN);
  console.log("[events] 전달:", r.assistant.id, r.by, posted.ok ? "성공" : posted.error);
  await slack("chat.postMessage", {
    channel: ev.channel,
    thread_ts: ev.ts,
    text: !posted.ok
      ? `⚠️ ${r.assistant.label} 채널에 전달하지 못했어요: ${posted.error}${appHint}`
      : appHint
      ? `📝 ${r.assistant.label} 담당이라 ${r.assistant.label} 채널에 적어뒀어요 (${r.by}).${appHint}`
      : `➡️ ${r.assistant.label}에게 전달했어요 (${r.by}). 결과가 오면 여기에 답글로 알려드릴게요.`,
  });
}

// 비서 채널에서 봇이 올린 요청글에 달린 답글을 원래 명령 스레드로 복사한다.
async function handleAssistantReply(ev, assistant) {
  const parent = await slack("conversations.history", {
    channel: ev.channel,
    latest: ev.thread_ts,
    inclusive: true,
    limit: 1,
    include_all_metadata: true,
  });
  const msg = parent.messages?.[0];
  let p = msg?.metadata?.event_type === META_TYPE ? msg.metadata.event_payload : null;
  const m = !p && msg?.text?.match(REF_RE);
  if (m) p = { origin_channel: m[1], origin_ts: m[2] };
  if (!p) return;
  await slack("chat.postMessage", {
    channel: p.origin_channel,
    thread_ts: p.origin_ts,
    text: `✅ *${assistant.label}* 답변\n${ev.text || "(첨부 또는 서식 메시지, 원본을 확인해주세요)"}`,
  });
}

// 브라우저로 주소를 열면 환경변수가 다 들어갔는지 보여준다 (값은 숨김).
export function GET() {
  const keys = ["SLACK_BOT_TOKEN", "SLACK_USER_TOKEN", "SLACK_SIGNING_SECRET", "COMMAND_CHANNEL_ID",
    ...ASSISTANTS.map((a) => a.channelEnv)];
  // 채널 ID는 비밀값이 아니라서 그대로 보여주고, 토큰류는 설정 여부만 보여준다.
  return Response.json(Object.fromEntries(keys.map((k) => {
    const v = process.env[k];
    if (!v) return [k, "없음"];
    return [k, k.startsWith("SLACK_") ? "설정됨" : JSON.stringify(v)];
  })));
}

export async function POST(request) {
  if (!SIGNING_SECRET || !TOKEN) {
    return new Response("SLACK_SIGNING_SECRET / SLACK_BOT_TOKEN 환경변수가 없어요", { status: 500 });
  }
  const raw = await request.text();
  if (!verifySignature(request.headers, raw)) {
    console.warn("[events] 서명 불일치: SLACK_SIGNING_SECRET 값을 확인하세요");
    return new Response("invalid signature", { status: 401 });
  }
  const body = JSON.parse(raw);

  if (body.type === "url_verification") {
    console.log("[events] Request URL 확인 요청 통과");
    return new Response(body.challenge, { headers: { "Content-Type": "text/plain" } });
  }
  // 슬랙 재전송은 무시해서 같은 명령이 두 번 전달되지 않게 한다.
  if (request.headers.get("x-slack-retry-num")) return new Response("ok");

  const ev = body.event;
  console.log("[events]", body.type, ev?.type, ev?.subtype || "", "channel=" + (ev?.channel || ""),
    ev?.thread_ts ? "thread" : "top");
  if (body.type !== "event_callback" || ev?.type !== "message") return new Response("ok");
  // 수정/삭제 같은 시스템 메시지와 이 관리자 봇이 쓴 글은 건너뛴다.
  // (다른 비서 앱이 봇으로 단 답글은 받아야 하므로 bot_message는 통과)
  const allowed = [undefined, "thread_broadcast", "bot_message"];
  if (!allowed.includes(ev.subtype)) return new Response("ok");
  const me = await whoami();
  if ((me.bot_id && ev.bot_id === me.bot_id) || (me.user_id && ev.user === me.user_id)) {
    return new Response("ok");
  }

  try {
    if (ev.channel === COMMAND_CHANNEL && !ev.thread_ts) {
      await handleCommand(ev);
    } else if (ev.thread_ts && ev.thread_ts !== ev.ts) {
      const assistant = ASSISTANTS.find((a) => process.env[a.channelEnv]?.trim() === ev.channel);
      if (assistant) await handleAssistantReply(ev, assistant);
    } else {
      console.log("[events] 처리 대상 아님: 명령 채널 ID =", JSON.stringify(COMMAND_CHANNEL));
    }
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
}
