from app.errores import sin_emails


def test_saca_los_emails_de_todo_el_evento():
    evento = {
        "exception": {
            "values": [{"value": "Key (email)=(ana.paz+kiosko@mail.com.ar) already exists"}]
        },
        "tags": {"kiosko": "5038f6e5"},
        "lista": ("hola juan@x.io", 3, None),
    }
    assert sin_emails(evento) == {
        "exception": {"values": [{"value": "Key (email)=([email]) already exists"}]},
        "tags": {"kiosko": "5038f6e5"},
        "lista": ["hola [email]", 3, None],
    }
