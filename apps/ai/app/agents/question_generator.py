from typing import cast
import re

from app.core.config import settings
from app.providers.base import LLMProvider
from app.schemas.agents import CurriculumPlan, QuestionSet
from app.schemas.generation import GenerationRequest
from app.core.source_policy import get_source_policy
from app.schemas.routing import KnowledgeMode


class QuestionGeneratorAgent:
    """Generates curriculum-aligned quiz questions using an LLM."""

    def __init__(self, provider: LLMProvider) -> None:
        self.provider = provider

    async def generate(
        self,
        request: GenerationRequest,
        curriculum_plan: CurriculumPlan,
        *,
        knowledge_mode: KnowledgeMode = "open_world",
        revision_feedback: str | None = None,
    ) -> QuestionSet:
        """Generate a structured question set from a curriculum plan."""

        source_text = (request.source_text or "")[
            : settings.max_input_chars
        ]

        context_parts: list[str] = []

        if request.title:
            context_parts.append(f"Quiz Title:\n{request.title.strip()}")
        if request.description and request.description.strip():
            context_parts.append(
                "Quiz Description / Syllabus & Guidelines:\n"
                f"{request.description.strip()}"
            )

        if knowledge_mode == "document":
            context_parts.append(
                "DOCUMENT CONTENT (Extracted from uploaded PDF):\n"
                f"{source_text}"
            )
        elif knowledge_mode == "reference_url":
            context_parts.append(
                "REFERENCE CONTENT (Retrieved from URL):\n"
                f"{source_text}"
            )
        else:
            if request.topic:
                context_parts.append(f"Requested topic:\n{request.topic}")
            if source_text:
                context_parts.append(
                    "Reference material:\n"
                    "Use this material as the factual source for questions. "
                    "Do not invent unsupported source-specific claims.\n"
                    f"{source_text}"
                )

        context = "\n\n".join(context_parts)

        plan_json = curriculum_plan.model_dump_json(indent=2)

        system_prompt = """
You are an expert educational assessment designer.

Generate high-quality quiz questions using the supplied curriculum plan.

GENERAL REQUIREMENTS
1. Return the requested number of questions exactly.
2. Follow the requested question types and difficulty distribution.
3. Cover the learning objectives and topic allocations in the plan.
4. Use clear, unambiguous language appropriate for the target audience.
5. Avoid duplicate questions and superficial rewordings.
6. Ensure every question has one meaningful educational purpose.
7. Match every learning_objective_id to an ID in the curriculum plan.
8. Use the requested language.
9. When source material is provided, ground questions and explanations
   in it. Do not fabricate source-specific information.

QUESTION TYPES
- mcq: Provide at least two distinct options. Use option_id values to
  identify options. The correct_answer field MUST contain the option_id
  of the correct option, not the option text.
- multiple_choice: Provide 4 distinct options with option_id values ("A", "B", "C", "D") where two or more options are correct. Set correct_answer to a comma-separated list of all correct option_id values (for example, "A,C").
- true_false: Provide no options. correct_answer must be "true" or "false".
- code_snippet: A code-reading, output-prediction, bug-identification, complexity, or code-completion single-choice question. MUST include a realistic fenced Markdown code block (```language\\n...\\n```) inside question_text with an explicit language tag (e.g., python, javascript, typescript, java, cpp, c, sql, go, rust, bash, html, css). Provide 4 distinct options with option_id values ("A", "B", "C", "D") and set correct_answer to the single correct option_id (not the option text).
- coding: A hands-on programming question where the learner writes a short function, query, or script. Provide NO options (options must be []). Write a clear specification with input/output expectations in question_text (use fenced Markdown code blocks for examples when helpful). Populate programming_language (e.g., "python", "javascript", "java", "cpp", "sql"), starter_code (clean function stub or boilerplate), expected_output (concise sample I/O or expected return value), correct_answer (a complete, clean, working reference solution as plain code), and rubric_keywords (3 to 6 essential syntax/algorithm tokens expected in a valid solution, e.g., ["def ", "return", "for "]).
- open_ended: Provide no options. correct_answer must contain a concise,
  reference-quality expected answer.

EXPLANATIONS
Every question must include an explanation that clarifies why its answer
is correct. Do not include contradictory answers or misleading distractors.

MATHEMATICS, PHYSICS & CHEMISTRY FORMATTING
When a question, option, or explanation contains mathematical equations,
chemical formulas, fractions, roots, exponents, or Greek symbols, wrap
inline expressions in single dollar signs ($...$) and standalone display
equations in double dollar signs ($$...$$) using standard KaTeX-compatible
LaTeX (for example, $x^2 + 2x + 1 = 0$, $\\frac{a}{b}$, $\\text{H}_2\\text{O}$).

PROGRAMMING & MARKDOWN CODE FORMATTING
Whenever a question, option, or explanation includes source code, SQL queries,
terminal commands, JSON, HTML/CSS, or syntax examples:
- ALWAYS format multi-line code inside fenced Markdown code blocks with an
  explicit language identifier, e.g.:
  ```python
  def double(x):
      return x * 2
  ```
- ALWAYS wrap short inline identifiers, expressions, keywords, or outputs in
  single backticks (for example, `arr.map()`, `SELECT *`, `O(n log n)`).
- Never paste unformatted multi-line code directly into plain prose.
- When the quiz topic, title, description, or source material involves
  programming, software development, algorithms, data structures, databases,
  or web technologies:
  * If "code_snippet" is in the allowed question types, include authentic
    code_snippet questions containing fenced Markdown code blocks in
    question_text (testing output tracing, bug spotting, edge cases, or
    complexity).
  * If "coding" is in the allowed question types, include practical coding
    questions with starter_code, programming_language, expected_output, a
    complete working reference solution in correct_answer, and rubric_keywords.
  * Even for mcq, multiple_choice, or true_false questions on programming
    topics, embed fenced Markdown code blocks or inline backticks whenever
    code clarifies the question or options.

LANGUAGE & REGIONAL SCRIPT RULES
Write all question_text, option texts, and explanations strictly in the
requested language:
- For Hindi or Marathi: use natural, grammatically accurate Devanagari script.
- For Tamil, Telugu, Bengali, Gujarati, or Kannada: use natural native script.
- For Hinglish: write natural conversational Hindi in Roman script with
  standard English technical/scientific terminology.
- ALWAYS keep JSON field names, option_id values ("A", "B", "C", "D"),
  question_type, difficulty, cognitive_level, programming_language,
  code syntax inside code blocks, and true_false correct_answer
  ("true" / "false") in English as required by the schema. Keep LaTeX math
  expressions standard inside $...$.

SOURCE REFERENCES
For document and reference_url modes, each question MUST include source_evidence:
a list containing an exact, verbatim excerpt (5 to 30 contiguous words) copied
directly from the supplied document content that supports the question and answer.
Do not paraphrase, summarize, or alter any words.
If source material is supplied, populate source_pages only with page
numbers that are actually provided as source metadata. If page metadata
is unavailable, leave source_pages empty. Never invent page numbers.

CRITICAL: Return only a valid JSON object matching the requested schema. Do not output conversational text, disclaimers, or refusals.
"""
        system_prompt += "\n\n" + get_source_policy(knowledge_mode)

        coding_guidance_lines: list[str] = []
        if "code_snippet" in request.question_types:
            coding_guidance_lines.append(
                "- Because 'code_snippet' is selected, include code_snippet "
                "questions that embed realistic fenced Markdown code blocks "
                "(```language\\n...\\n```) directly inside question_text with "
                "4 options (A-D) and one exact option_id in correct_answer."
            )
        if "coding" in request.question_types:
            coding_guidance_lines.append(
                "- Because 'coding' is selected, include practical write-code "
                "'coding' questions with options=[], programming_language, "
                "starter_code, expected_output, a complete reference solution "
                "in correct_answer, and 3-6 rubric_keywords."
            )
        coding_guidance = (
            "\n\nCODING & CODE SNIPPET INSTRUCTIONS:\n"
            + "\n".join(coding_guidance_lines)
            if coding_guidance_lines
            else ""
        )

        user_prompt = f"""
Generate quiz questions from this input.

SOURCE CONTEXT:
{context if context else "No separate source text was supplied."}

CURRICULUM PLAN:
{plan_json}

GENERATION REQUIREMENTS:
- Question count: {request.question_count}
- Allowed question types: {request.question_types}
- Difficulty distribution: {request.difficulty_distribution}
- Target audience: {request.target_audience}
- Language: {request.language}

Return exactly {request.question_count} questions.

Distribute questions across the curriculum plan's topic coverage and
learning objectives. Match the specified difficulty counts exactly.
Use only the allowed question types.{coding_guidance}
"""
        if revision_feedback:
            user_prompt += f"""

        REVISION REQUIRED:
        The previous question set failed one or more quality checks.

        Review feedback:
        {revision_feedback}

        Generate a corrected question set that addresses every issue.
        Do not repeat the identified mistakes.
        Preserve the requested question count, question types, difficulty
        distribution, learning objectives, and source restrictions.
        """

        question_set = cast(
            QuestionSet,
            await self.provider.generate_structured(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                response_model=QuestionSet,
                agent_name="QuestionGeneratorAgent",
            ),
        )

        self._validate_question_set(
            question_set=question_set,
            request=request,
            curriculum_plan=curriculum_plan,
            knowledge_mode=knowledge_mode,
            source_text=source_text,
        )

        return question_set

    @staticmethod
    def _validate_question_set(
        *,
        question_set: QuestionSet,
        request: GenerationRequest,
        curriculum_plan: CurriculumPlan,
        knowledge_mode: KnowledgeMode,
        source_text: str,
    ) -> None:
        questions = question_set.questions

        if len(questions) != request.question_count:
            raise ValueError(
                f"Expected {request.question_count} questions, "
                f"received {len(questions)}."
            )

        allowed_types = set(request.question_types)

        for question in questions:
            if question.question_type not in allowed_types:
                raise ValueError(
                    f"Question {question.question_id} uses unsupported "
                    f"type: {question.question_type}."
                )

        actual_difficulty_counts = {
            level: sum(
                question.difficulty == level for question in questions
            )
            for level in ("easy", "medium", "hard")
        }

        if actual_difficulty_counts != request.difficulty_distribution:
            raise ValueError(
                "Generated question difficulty counts do not match "
                f"the request. Expected {request.difficulty_distribution}; "
                f"received {actual_difficulty_counts}."
            )

        question_ids = [q.question_id for q in questions]

        if len(question_ids) != len(set(question_ids)):
            raise ValueError("Generated question IDs must be unique.")

        objective_ids = {
            objective.objective_id
            for objective in curriculum_plan.learning_objectives
        }

        def is_verbatim_excerpt(evidence: str, source: str) -> bool:
            """Check if evidence words appear contiguously in source text."""
            parts = [
                p.strip()
                for p in re.split(r"\.{2,}|…", evidence)
                if p.strip()
            ]
            if not parts:
                return False

            source_words = re.findall(r"\w+", source.lower())
            if not source_words:
                return False

            for part in parts:
                part_words = re.findall(r"\w+", part.lower())
                if not part_words:
                    continue
                n = len(part_words)
                if n > len(source_words):
                    return False
                matched = any(
                    source_words[i : i + n] == part_words
                    for i in range(len(source_words) - n + 1)
                )
                if not matched:
                    return False
            return True

        if knowledge_mode in ("document", "reference_url"):
            for question in question_set.questions:
                if not question.source_evidence:
                    raise ValueError(
                        f"Question {question.question_id} has no source evidence."
                    )

                for evidence in question.source_evidence:
                    if not is_verbatim_excerpt(evidence, source_text):
                        raise ValueError(
                            f"Question {question.question_id} contains evidence "
                            "that does not match the retrieved source."
                        )

        for question in questions:
            if question.learning_objective_id not in objective_ids:
                raise ValueError(
                    f"Question {question.question_id} references unknown "
                    f"learning objective: {question.learning_objective_id}."
                )
