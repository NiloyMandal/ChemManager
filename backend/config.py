import os 

class Config:
    DEBUG = False
    SQLALCHEMY_TRACK_MODIFICATION = False 

class LocalDevelopmentConfig(Config):
    DEBUG = True 

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", 
        "postgresql://postgres:password@localhost:5432/app_db"
    )

    SECRET_KEY = os.getenv(
        "SECRET_KEY",
        "dev-secret-key"
    )

    JWT_SECRET_KEY = os.getenv(
        "JWT_SECRET_KEY",
        "jwt-dev-secret"
    )

    WTF_CSRF_ENABLED = False