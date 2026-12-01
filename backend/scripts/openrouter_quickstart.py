"""
Standalone OpenRouter API end-to-end quickstart check for PortalRescue AI.

Run from the repository root:
  backend\\.venv\\Scripts\\python.exe backend/scripts/openrouter_quickstart.py
Optional flags/args:
  --model anthropic/claude-3.5-sonnet
  --prompt "Explain how AadhaarFaceRD helps with NSP OTR Error 904 in two sentences."
"""

import argparse
import os
from pathlib import Path
import sys

from dotenv import load_dotenv
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    OpenAI,
    RateLimitError,
)

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_KEYS_URL = "https://openrouter.ai/keys"
DEFAULT_MODEL = "openai/gpt-4o-mini"


def main() -> int:
    backend_env = Path(__file__).resolve().parent.parent / ".env"
    if backend_env.exists():
        load_dotenv(dotenv_path=backend_env, override=False)

    parser = argparse.ArgumentParser(description="Verify OpenRouter API request end-to-end.")
    parser.add_argument(
        "--model",
        default=os.getenv("OPENROUTER_MODEL", DEFAULT_MODEL),
        help=f"OpenRouter model slug from https://openrouter.ai/models (default: {DEFAULT_MODEL})",
    )
    parser.add_argument(
        "--prompt",
        default=(
            "In 2 short sentences, confirm you are responding cleanly via OpenRouter "
            "and remind citizens never to share Aadhaar numbers or OTPs."
        ),
        help="Prompt text to send to OpenRouter.",
    )
    args = parser.parse_args()

    api_key = (os.getenv("OPENROUTER_API_KEY") or "").strip().strip('"').strip("'")
    if not api_key:
        print(
            "Error: OPENROUTER_API_KEY environment variable is not set.\n"
            f"Please create an API key at {OPENROUTER_KEYS_URL} and set OPENROUTER_API_KEY "
            "in backend/.env or your shell environment.",
            file=sys.stderr,
        )
        return 1

    client = OpenAI(
        base_url=OPENROUTER_BASE_URL,
        api_key=api_key,
        timeout=30.0,
    )

    try:
        completion = client.chat.completions.create(
            model=args.model,
            messages=[
                {
                    "role": "system",
                    "content": "You are a concise, helpful assistant for PortalRescue AI.",
                },
                {"role": "user", "content": args.prompt},
            ],
            extra_headers={
                "HTTP-Referer": os.getenv("OPENROUTER_SITE_URL", "http://localhost:5175"),
                "X-OpenRouter-Title": "PortalRescue AI",
            },
        )
        reply = (completion.choices[0].message.content or "").strip()
        print(f"Model: {completion.model or args.model}")
        print(f"Reply: {reply}")
        return 0
    except AuthenticationError:
        print(
            f"OpenRouter authentication failed (401). Check OPENROUTER_API_KEY at {OPENROUTER_KEYS_URL}.",
            file=sys.stderr,
        )
        return 2
    except RateLimitError:
        print("OpenRouter rate limit exceeded (429). Retry shortly.", file=sys.stderr)
        return 3
    except APITimeoutError:
        print("OpenRouter request timed out.", file=sys.stderr)
        return 4
    except APIConnectionError:
        print("Network error reaching https://openrouter.ai/api/v1.", file=sys.stderr)
        return 5
    except APIStatusError as exc:
        print(f"OpenRouter HTTP {exc.status_code}: request rejected.", file=sys.stderr)
        return 6


if __name__ == "__main__":
    raise SystemExit(main())
