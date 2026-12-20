"""PacketMind API foundation. Model endpoints arrive with the training milestone."""

from fastapi import FastAPI

app = FastAPI(title="PacketMind API", version="0.1.0")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "packetmind-api"}
