import services.genai_service as genai_service


def test_build_generate_content_url_uses_default_aipipe_base(monkeypatch):
    monkeypatch.delenv("GENAI_BASE_URL", raising=False)

    url = genai_service._build_generate_content_url("gemini-2.0-flash")

    assert url == "https://aipipe.org/geminiv1beta/models/gemini-2.0-flash:generateContent"


def test_build_generate_content_url_normalizes_google_v1_to_v1beta(monkeypatch):
    monkeypatch.setenv("GENAI_BASE_URL", "https://generativelanguage.googleapis.com/v1")

    url = genai_service._build_generate_content_url("gemini-2.0-flash")

    assert (
        url
        == "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    )


def test_build_generate_content_url_appends_v1beta_when_google_base_has_no_version(monkeypatch):
    monkeypatch.setenv("GENAI_BASE_URL", "https://generativelanguage.googleapis.com")

    url = genai_service._build_generate_content_url("gemini-2.0-flash")

    assert (
        url
        == "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    )


def test_build_generate_content_url_keeps_google_v1beta_as_is(monkeypatch):
    monkeypatch.setenv("GENAI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta")

    url = genai_service._build_generate_content_url("gemini-2.0-flash")

    assert (
        url
        == "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    )
