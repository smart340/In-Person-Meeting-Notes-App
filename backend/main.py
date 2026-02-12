import logging
import os
import tempfile

from dotenv import load_dotenv
load_dotenv()
from contextlib import asynccontextmanager

import httpx
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pydantic import BaseModel
from supabase import create_client, Client

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
EXPO_ACCESS_TOKEN = os.environ.get("EXPO_ACCESS_TOKEN", "")


class ProcessMeetingRequest(BaseModel):
    audio_url: str
    meeting_id: str
    push_token: str | None = None


def get_supabase() -> Client:
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(status_code=500, detail="Supabase not configured")
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)


def get_openai() -> OpenAI:
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="OpenAI not configured")
    return OpenAI(api_key=OPENAI_API_KEY)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(title="Meeting Notes API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


async def run_process_meeting(audio_url: str, meeting_id: str, push_token: str | None) -> None:
    """Background task: download → transcribe → summarize → update DB → send push."""
    tmp_path = None
    try:
        client = get_openai()

        with tempfile.NamedTemporaryFile(suffix=".m4a", delete=False) as tmp:
            tmp_path = tmp.name
            async with httpx.AsyncClient(timeout=60.0) as http:
                logger.info("Downloading audio from %s", audio_url[:80])
                r = await http.get(audio_url)
                r.raise_for_status()
                tmp.write(r.content)

        with open(tmp_path, "rb") as f:
            logger.info("Transcribing with Whisper...")
            transcript_response = client.audio.transcriptions.create(
                model="whisper-1",
                file=f,
            )
        transcript = transcript_response.text or ""

        logger.info(transcript)
        logger.info("Summarizing with GPT...")
        summary_response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": "Summarize the following meeting transcript in 2–4 short paragraphs. Be concise."},
                {"role": "user", "content": transcript or "(No speech detected)"},
            ],
            max_tokens=500,
        )
        summary = (summary_response.choices[0].message.content or "").strip()

        logger.info("Updating DB for meeting %s", meeting_id)
        update_url = f"{SUPABASE_URL.strip('/')}/rest/v1/meetings?id=eq.{meeting_id}"
        async with httpx.AsyncClient(timeout=30.0) as http:
            r = await http.patch(
                update_url,
                json={
                    "status": "processed",
                    "transcript": transcript,
                    "summary": summary,
                },
                headers={
                    "apikey": SUPABASE_SERVICE_ROLE_KEY,
                    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                    "Content-Type": "application/json",
                    "Prefer": "return=representation",
                },
            )
            if r.status_code >= 400:
                logger.error("DB update failed: %s %s", r.status_code, r.text)
                raise RuntimeError(f"Supabase update failed: {r.status_code} {r.text}")
            data = r.json()
            if not data:
                logger.error("DB update returned 0 rows (check SUPABASE_SERVICE_ROLE_KEY and meeting_id)")
                raise RuntimeError("Update matched 0 rows - verify backend uses SUPABASE_SERVICE_ROLE_KEY")
            logger.info("DB updated: meeting %s has transcript (%s chars) and summary (%s chars)", meeting_id, len(transcript), len(summary))

        if push_token and push_token.startswith("ExponentPushToken"):
            await send_expo_push(push_token, meeting_id)
            logger.info("Push notification sent for meeting %s", meeting_id)
        else:
            logger.info("No push token or invalid token, skip notification")
    except Exception as e:
        logger.exception("Process meeting failed: %s", e)
        try:
            update_url = f"{SUPABASE_URL.strip('/')}/rest/v1/meetings?id=eq.{meeting_id}"
            async with httpx.AsyncClient(timeout=10.0) as http:
                await http.patch(
                    update_url,
                    json={"status": "pending"},
                    headers={
                        "apikey": SUPABASE_SERVICE_ROLE_KEY,
                        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                        "Content-Type": "application/json",
                    },
                )
        except Exception:
            pass
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


@app.post("/process-meeting")
async def process_meeting(body: ProcessMeetingRequest, background_tasks: BackgroundTasks):
    meeting_id = body.meeting_id
    push_token = body.push_token
    audio_url = body.audio_url

    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY not set")
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(status_code=500, detail="Supabase not configured")

    background_tasks.add_task(run_process_meeting, audio_url, meeting_id, push_token)
    return {"ok": True, "meeting_id": meeting_id, "message": "Processing started. You will receive a push notification when the transcript is ready."}


async def send_expo_push(push_token: str, meeting_id: str) -> None:
    if not push_token or not push_token.startswith("ExponentPushToken"):
        return
    payload = [
        {
            "to": push_token,
            "title": "Meeting notes ready",
            "body": "Your transcript and summary are ready.",
            "data": {"meetingId": meeting_id},
            "sound": "default",
        }
    ]
    headers = {"Content-Type": "application/json"}
    if EXPO_ACCESS_TOKEN:
        headers["Authorization"] = f"Bearer {EXPO_ACCESS_TOKEN}"
    async with httpx.AsyncClient() as client:
        r = await client.post("https://exp.host/--/api/v2/push/send", json=payload, headers=headers)
        if r.status_code >= 400:
            logger.warning("Expo push failed: %s %s", r.status_code, r.text)
