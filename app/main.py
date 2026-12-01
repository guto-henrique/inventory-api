import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import categories, movements, products

app = FastAPI(title="API Gestão de Inventário")

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# inclusão de rotas
app.include_router(categories.router)
app.include_router(movements.router)
app.include_router(products.router)



