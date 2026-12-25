from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    # Server
    ENVIRONMENT: str = "development"
    PORT: int = 3004
    HOST: str = "0.0.0.0"
    
    # GroqCloud AI
    GROQ_API_KEY: str
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    
    # OpenAI (optional)
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o"
    WHISPER_MODEL: str = "whisper-1"
    TTS_MODEL: str = "tts-1"
    TTS_VOICE: str = "alloy"

    # Deepgram (voice input)
    DEEPGRAM_API_KEY: Optional[str] = None
    DEEPGRAM_VERSION: str = "v2"
    DEEPGRAM_MODEL: str = "flux-general-en"
    
    # Services
    CORE_SERVICE_URL: str = "http://core-service:3005"
    AUTH_SERVICE_URL: str = "http://auth-service:5000"
    
    # Dapr (interview reports are published as events instead of calling Core directly)
    DAPR_ENABLED: bool = False
    DAPR_HTTP_PORT: int = 3500
    DAPR_PUBSUB_NAME: str = "hr-pubsub"
    DAPR_INTERVIEW_TOPIC: str = "interview.completed"
    DAPR_STATE_STORE: str = "hr-state"

    # JWT
    JWT_SECRET: str
    INTERNAL_WEBHOOK_TOKEN: Optional[str] = None
    
    # spaCy
    SPACY_MODEL: str = "fr_core_news_md"
    
    # Interview
    INTERVIEW_MAX_QUESTIONS_EMBAUCHE: int = 7
    INTERVIEW_MAX_QUESTIONS_STAGE: int = 5
    INTERVIEW_TOKEN_EXPIRY_HOURS: int = 48
    INTERVIEW_DEFAULT_LANGUAGE: str = "fr"
    INTERVIEW_DEFAULT_MODE: str = "VOICE"
    INTERVIEW_DEFAULT_GREETING: str = "hello"

    # Voice agent runtime profile (shared with frontend, no secrets)
    INTERVIEW_SPEAK_PROVIDER: str = "eleven_labs"
    INTERVIEW_SPEAK_MODEL_ID: str = "eleven_multilingual_v2"
    INTERVIEW_SPEAK_VOICE_ID: str = "cgSgspJ2msm6clMCkdW9"
    INTERVIEW_THINK_PROVIDER: str = "anthropic"
    INTERVIEW_THINK_MODEL: str = "claude-haiku-4-5"
    INTERVIEW_AUDIO_INPUT_ENCODING: str = "linear16"
    INTERVIEW_AUDIO_INPUT_SAMPLE_RATE: int = 48000
    INTERVIEW_AUDIO_OUTPUT_ENCODING: str = "linear16"
    INTERVIEW_AUDIO_OUTPUT_SAMPLE_RATE: int = 24000
    INTERVIEW_AUDIO_OUTPUT_CONTAINER: str = "none"
    
    # Logging
    LOG_LEVEL: str = "INFO"
    
    # Security
    # Comma-separated list of browser origins allowed by CORS (the frontend / gateway).
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://localhost"
    # Refuse interviews when Redis (single-use token store) is down, instead of failing open.
    INTERVIEW_TOKEN_STRICT: bool = False

    # Redis (single-use interview tokens, caching)
    REDIS_URL: Optional[str] = None
    REDIS_HOST: str = "redis"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: Optional[str] = None
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()