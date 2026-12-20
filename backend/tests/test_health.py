from app.main import health


def test_health_reports_service_identity():
    assert health() == {"status": "ok", "service": "packetmind-api"}
