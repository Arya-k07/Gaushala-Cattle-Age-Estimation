import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import roboflow_age  # noqa: E402


def test_empty_workflow_output_is_reported_not_faked():
    # What the current (step-less) workflow actually returns: [{}] -> {}
    body = roboflow_age.summarize({})
    assert body["success"] is False
    assert body["status"] == "no_workflow_output"
    assert body["detections"] == []
    assert "predicted_class" not in body


def test_output_without_detections():
    body = roboflow_age.summarize({"model_predictions": {"image": {"width": 640, "height": 480}, "predictions": []}})
    assert body["success"] is False
    assert body["status"] == "no_detections"


def test_detections_sorted_and_top_class_reported():
    output = {
        "model_predictions": {
            "image": {"width": 640, "height": 480},
            "predictions": [
                {"class": "2", "confidence": 0.41, "x": 10, "y": 20, "width": 30, "height": 40},
                {"class": "4", "confidence": 0.873, "x": 50, "y": 60, "width": 70, "height": 80},
            ],
        }
    }
    body = roboflow_age.summarize(output)
    assert body["success"] is True
    assert body["predicted_class"] == "4"
    assert body["confidence_percent"] == 87.3
    assert [d["class"] for d in body["detections"]] == ["4", "2"]
    assert body["detections"][0]["box"] == {"x": 50, "y": 60, "width": 70, "height": 80}
    assert body["workflow_outputs"] == ["model_predictions"]


def test_annotated_image_is_returned_when_workflow_has_visualization():
    output = {
        "predictions": {"predictions": [{"class": "1", "confidence": 0.9}]},
        "label_visualization": {"type": "base64", "value": "abc123"},
    }
    body = roboflow_age.summarize(output)
    assert body["annotated_image"] == "data:image/jpeg;base64,abc123"


def test_missing_api_key_raises_not_configured(monkeypatch):
    monkeypatch.delenv("ROBOFLOW_API_KEY", raising=False)
    monkeypatch.setattr(roboflow_age, "_client", None)
    try:
        roboflow_age.run_workflow(None)
    except roboflow_age.RoboflowNotConfigured:
        return
    raise AssertionError("expected RoboflowNotConfigured")
