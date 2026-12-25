from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.api import router

app = FastAPI(title="Falven")
app.include_router(router)


@app.middleware("http")
async def cabeceras(request, call_next):
    r = await call_next(request)
    # sin esto el navegador guarda app.css/app.js a su criterio y tras un deploy mezcla versiones; revalida con ETag (304 barato) y las fotos traen el suyo
    r.headers.setdefault("Cache-Control", "no-cache")
    r.headers["X-Content-Type-Options"] = "nosniff"  # una foto subida no se puede hacer pasar por código
    r.headers["Strict-Transport-Security"] = "max-age=31536000"  # siempre por https, también si alguien escribe http:// en un wifi público
    r.headers["X-Frame-Options"] = "DENY"  # nadie mete Falven dentro de otra página; el resto de la política está en index.html
    return r


app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "static", html=True), name="static")
