import json
import os

from jsonschema import Draft202012Validator

TOPICS = ["fl_events", "control"]

COMMAND_OK = ["play", "pause", "stop", "set_speed"]

# doc file schema
schema_path = os.path.join(os.path.dirname(__file__), "schemas", "fl_event.schema.json")
with open(schema_path, encoding="utf-8") as f:
    fl_event_schema = json.load(f)

fl_event_validator = Draft202012Validator(fl_event_schema)

def check_payload(topic, payload):
    """Kiem tra payload. Dung thi tra ve payload, sai thi nem ValueError."""
    if not isinstance(payload, dict):
        raise ValueError("payload phai la object JSON")

    if topic == "fl_events":
        # lay loi dau tien (neu co) de bao cho nguoi gui
        errors = list(fl_event_validator.iter_errors(payload))
        if errors:
            loi = errors[0]
            vi_tri = ".".join(str(p) for p in loi.path)
            raise ValueError("Sai schema fl-event/v1 (" + vi_tri + "): " + loi.message)

    elif topic == "control":
        if payload.get("command") not in COMMAND_OK:
            raise ValueError("command phai la mot trong " + str(COMMAND_OK))

    return payload
