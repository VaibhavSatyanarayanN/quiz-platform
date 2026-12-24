import hmac
import json
import logging
import os
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field, ValidationError

from app.core.config import settings
from app.orchestration.factory import create_generation_workflow
from app.providers.gemini_provider import GeminiProvider
from app.schemas.generation import GenerationRequest, GenerationResponse
from app.services.pdf_extraction import (
    PDFExtractionError,
    extract_text_from_pdf,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="Quiz Platform AI Service",
    version="1.0.0",
)

workflow = create_generation_workflow()

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def verify_internal_api_key(
    x_internal_api_key: Optional[str] = Header(
        default=None,
        alias="X-Internal-Api-Key",
    ),
) -> None:
    """Protect AI generation endpoints with a shared internal API key when configured or in production."""
    expected = (
        os.getenv("AI_INTERNAL_API_KEY", "").strip()
        or settings.internal_api_key
    )
    app_env = os.getenv("APP_ENV", settings.app_env).strip().lower()

    if not expected:
        if app_env == "production":
            logger.error("AI_INTERNAL_API_KEY is not configured in production.")
            raise HTTPException(
                status_code=503,
                detail="AI service internal authentication is not configured.",
            )
        return

    provided = (x_internal_api_key or "").strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized internal AI request.",
        )


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ai",
    }


@app.post(
    "/generate",
    response_model=GenerationResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def generate_quiz(request: GenerationRequest):
    try:
        return await workflow.run(request)
    except Exception:
        logger.exception("Quiz generation failed")
        raise


@app.post(
    "/generate-from-pdf",
    response_model=GenerationResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def generate_quiz_from_pdf(
    file: UploadFile = File(...),
    question_count: int = Form(10),
    question_types: str = Form('["mcq"]'),
    difficulty_distribution: str = Form(
        '{"easy": 3, "medium": 5, "hard": 2}'
    ),
    target_audience: str = Form("General learners"),
    language: str = Form("English"),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    max_revision_attempts: int = Form(1),
):
    try:
        if not file.filename or not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail="Please upload a file with a .pdf extension.",
            )

        # Read at most one byte beyond the limit to detect oversized files.
        pdf_bytes = await file.read(MAX_UPLOAD_BYTES + 1)

        if len(pdf_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="PDF file exceeds the 10 MB upload limit.",
            )

        if file.content_type not in (
            None,
            "application/pdf",
            "application/octet-stream",
        ):
            raise HTTPException(
                status_code=415,
                detail="Unsupported content type. Upload a PDF.",
            )

        extracted_text = extract_text_from_pdf(pdf_bytes)

        question_types_value = question_types.strip()
        difficulty_value = difficulty_distribution.strip()

        if not question_types_value:
            question_types_value = '["mcq"]'

        if not difficulty_value:
            difficulty_value = '{"easy": 3, "medium": 5, "hard": 2}'

        try:
            parsed_question_types = json.loads(question_types_value)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid question_types JSON: {exc.msg}",
            ) from exc

        try:
            parsed_difficulty = json.loads(difficulty_value)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid difficulty_distribution JSON: {exc.msg}",
            ) from exc

        if not isinstance(parsed_question_types, list):
            raise HTTPException(
                status_code=400,
                detail='question_types must be a JSON array, e.g. ["mcq"].',
            )

        if not isinstance(parsed_difficulty, dict):
            raise HTTPException(
                status_code=400,
                detail="difficulty_distribution must be a JSON object.",
            )

        request = GenerationRequest(
            title=title.strip() if title and title.strip() else None,
            description=description.strip() if description and description.strip() else None,
            topic=(title.strip() if title and title.strip() else None)
            or (
                f"Assessment from {file.filename}"
                if file.filename
                else "Assessment from uploaded document"
            ),
            source_text=None,
            question_count=question_count,
            question_types=parsed_question_types,
            difficulty_distribution=parsed_difficulty,
            target_audience=target_audience,
            language=language,
            max_revision_attempts=max_revision_attempts,
        )

        return await workflow.run(
            request,
            has_pdf_upload=True,
            extracted_pdf_text=extracted_text,
        )

    except HTTPException:
        raise
    except PDFExtractionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValidationError as exc:
        formatted_errors = [
            {"loc": list(err["loc"]), "msg": err["msg"], "type": err["type"]}
            for err in exc.errors()
        ]
        raise HTTPException(
            status_code=422,
            detail=formatted_errors,
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception:
        logger.exception("PDF quiz generation failed")
        raise HTTPException(
            status_code=500,
            detail="Quiz generation failed. Check the service logs.",
        )
    finally:
        await file.close()


class FlashcardGenerationRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)
    card_count: int = Field(default=8, ge=3, le=30)
    language: str = Field(default="English", max_length=60)
    source_text: Optional[str] = Field(default=None, max_length=15000)


class GeneratedFlashcardItem(BaseModel):
    front: str
    back: str
    hint: Optional[str] = None


class FlashcardGenerationResponse(BaseModel):
    title: str
    cards: list[GeneratedFlashcardItem]


@app.post(
    "/generate-flashcards",
    response_model=FlashcardGenerationResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def generate_flashcards(request: FlashcardGenerationRequest):
    """Generate concise study flashcards in English, Hindi, Hinglish, or regional languages."""
    try:
        provider = getattr(getattr(workflow, "planner", None), "provider", None) or GeminiProvider()
        system_prompt = (
            "You are an expert Indian curriculum educator creating study flashcards for active recall. "
            "Write clear, exam-focused question/term prompts on the front, concise accurate answers on the back, "
            "and a short helpful memory hint. Use LaTeX wrapped in $...$ for math/science formulas when helpful. "
            f"Write all card content strictly in {request.language}."
        )
        source_block = (
            f"\n\nBase the flashcards primarily on these study notes:\n{request.source_text}"
            if request.source_text
            else ""
        )
        user_prompt = (
            f"Create exactly {request.card_count} study flashcards for the topic: '{request.topic}'."
            f"{source_block}\nReturn structured JSON with a deck title and cards array."
        )
        result = await provider.generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=FlashcardGenerationResponse,
            agent_name="FlashcardGeneratorAgent",
        )
        return result
    except Exception:
        logger.exception("Flashcard generation failed")
        raise HTTPException(
            status_code=500,
            detail="Flashcard generation failed. Check the AI service logs.",
        )
