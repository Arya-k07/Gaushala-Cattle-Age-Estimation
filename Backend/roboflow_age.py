"""Cattle dental age estimation through a hosted Roboflow workflow.

Configuration comes from environment variables (or Backend/.env):
    ROBOFLOW_API_KEY      required
    ROBOFLOW_WORKSPACE    default: om-jadhav-yd4br
    ROBOFLOW_WORKFLOW_ID  default: agge-laijp
    ROBOFLOW_API_URL      default: https://serverless.roboflow.com
"""

import os

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

API_URL = os.getenv("ROBOFLOW_API_URL", "https://serverless.roboflow.com")
WORKSPACE = os.getenv("ROBOFLOW_WORKSPACE", "om-jadhav-yd4br")
WORKFLOW_ID = os.getenv("ROBOFLOW_WORKFLOW_ID", "agge-laijp")
MODEL_NAME = f"Roboflow workflow {WORKSPACE}/{WORKFLOW_ID}"


class RoboflowNotConfigured(RuntimeError):
    pass


class RoboflowRequestFailed(RuntimeError):
    pass


_client = None


def _get_client():
    global _client
    if _client is None:
        api_key = os.getenv("ROBOFLOW_API_KEY")
        if not api_key:
            raise RoboflowNotConfigured(
                "ROBOFLOW_API_KEY is not set. Add it to Backend/.env."
            )
        from inference_sdk import InferenceHTTPClient, InferenceConfiguration

        _client = InferenceHTTPClient(api_url=API_URL, api_key=api_key).configure(
            InferenceConfiguration(api_key_transport="header")
        )
    return _client


def run_workflow(image):
    """Send a PIL image to the workflow and return its raw output dict."""
    try:
        result = _get_client().run_workflow(
            workspace_name=WORKSPACE,
            workflow_id=WORKFLOW_ID,
            images={"image": image},
            use_cache=True,
        )
    except RoboflowNotConfigured:
        raise
    except Exception as exc:
        message = getattr(exc, "api_message", None) or str(exc)
        raise RoboflowRequestFailed(f"Roboflow request failed: {message}") from exc

    if not isinstance(result, list) or not result:
        return {}
    return result[0] if isinstance(result[0], dict) else {}


def _find_predictions(node):
    """Collect detection dicts (with 'class' and 'confidence') anywhere in the output."""
    found = []
    if isinstance(node, dict):
        preds = node.get("predictions")
        if isinstance(preds, list) and all(
            isinstance(p, dict) and "class" in p and "confidence" in p for p in preds
        ):
            found.extend(preds)
        else:
            for value in node.values():
                found.extend(_find_predictions(value))
    elif isinstance(node, list):
        for value in node:
            found.extend(_find_predictions(value))
    return found


def _find_image(node):
    """Return the first base64 image a workflow visualization block produced, if any."""
    if isinstance(node, dict):
        if node.get("type") == "base64" and isinstance(node.get("value"), str):
            return "data:image/jpeg;base64," + node["value"]
        for value in node.values():
            image = _find_image(value)
            if image:
                return image
    elif isinstance(node, list):
        for value in node:
            image = _find_image(value)
            if image:
                return image
    return None


def summarize(output):
    """Turn the raw workflow output into the API response body."""
    detections = sorted(
        (
            {
                "class": str(p["class"]),
                "confidence": round(float(p["confidence"]), 6),
                "confidence_percent": round(float(p["confidence"]) * 100, 2),
                "box": {k: p[k] for k in ("x", "y", "width", "height") if k in p},
            }
            for p in _find_predictions(output)
        ),
        key=lambda d: d["confidence"],
        reverse=True,
    )

    response = {
        "model": MODEL_NAME,
        "detections": detections,
        "annotated_image": _find_image(output),
        "workflow_outputs": sorted(output.keys()),
    }

    if not output:
        return {
            **response,
            "success": False,
            "status": "no_workflow_output",
            "message": (
                "The Roboflow workflow returned no outputs. Add a model step and "
                "an output to the workflow in Roboflow, then save it."
            ),
        }
    if not detections:
        return {
            **response,
            "success": False,
            "status": "no_detections",
            "message": "No teeth were detected. Upload a clear, close-up photo of the cattle's front teeth.",
        }

    top = detections[0]
    return {
        **response,
        "success": True,
        "status": "ok",
        "predicted_class": top["class"],
        "confidence": top["confidence"],
        "confidence_percent": top["confidence_percent"],
    }
