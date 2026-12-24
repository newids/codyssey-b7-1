// render.py가 만든 파일
const DATA = {
 "okLogs": [
  {
   "time": "17:12:37",
   "level": "INFO",
   "text": "request_received user_id=1 path=/api/chat",
   "event": "request_received"
  },
  {
   "time": "17:12:37",
   "level": "INFO",
   "text": "context_loaded user_id=1 request_id=3b0ab027ccc5 turns=0",
   "event": "context_loaded"
  },
  {
   "time": "17:12:37",
   "level": "INFO",
   "text": "ai_call_start user_id=1 request_id=3b0ab027ccc5",
   "event": "ai_call_start"
  },
  {
   "time": "17:12:37",
   "level": "INFO",
   "text": "ai_call_success request_id=3b0ab027ccc5 latency_ms=9",
   "event": "ai_call_success"
  },
  {
   "time": "17:12:37",
   "level": "INFO",
   "text": "db_save_success user_id=1 request_id=3b0ab027ccc5 chat_id=1",
   "event": "db_save_success"
  }
 ],
 "failLogs": [
  {
   "time": "17:12:42",
   "level": "ERROR",
   "text": "ai_call_failed request_id=e07b188f9755 error=AI_TIMEOUT cause=APITimeoutError latency_ms=4506",
   "event": "ai_call_failed"
  },
  {
   "time": "17:12:42",
   "level": "INFO",
   "text": "db_save_success user_id=1 request_id=e07b188f9755 chat_id=3",
   "event": "db_save_success"
  }
 ],
 "failMessage": "현재 응답이 지연되고 있어요. 잠시 후 다시 시도해 주세요. (error: AI_TIMEOUT)",
 "messages": [
  {
   "role": "user",
   "content": "배포 방법 알려줘"
  },
  {
   "role": "assistant",
   "content": "서버에 코드를 올리고 .env를 만든 뒤, systemd로 앱을 실행하고 Nginx로 외부 요청을 연결하면 됩니다."
  },
  {
   "role": "user",
   "content": "내가 방금 뭘 물어봤지?"
  }
 ],
 "dialog": [
  {
   "question": "배포 방법 알려줘",
   "answer": "서버에 코드를 올리고 .env를 만든 뒤, systemd로 앱을 실행하고 Nginx로 외부 요청을 연결하면 됩니다."
  },
  {
   "question": "내가 방금 뭘 물어봤지?",
   "answer": "직전에 “배포 방법 알려줘”라고 물어보셨습니다."
  }
 ],
 "chats": [
  {
   "id": 1,
   "user_id": 1,
   "question": "배포 방법 알려줘",
   "answer": "서버에 코드를 올리고 .env를 만든 뒤, sy… (64자)",
   "error_code": null,
   "request_id": "3b0ab027ccc5"
  },
  {
   "id": 2,
   "user_id": 1,
   "question": "내가 방금 뭘 물어봤지?",
   "answer": "직전에 “배포 방법 알려줘”라고 물어보셨습니다.",
   "error_code": null,
   "request_id": "f32dea1eb6fb"
  },
  {
   "id": 3,
   "user_id": 1,
   "question": "긴 글 요약해줘",
   "answer": null,
   "error_code": "AI_TIMEOUT",
   "request_id": "e07b188f9755"
  },
  {
   "id": 4,
   "user_id": 1,
   "question": "요금제 알려줘",
   "answer": null,
   "error_code": "AI_BUSY",
   "request_id": "d7ecaef6576a"
  }
 ],
 "tests": {
  "passed": 14,
  "coverage": 96
 }
};
