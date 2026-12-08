import os
import json
import base64
import io

import numpy as np
import pandas as pd
import joblib
import torch
from torchvision import models, transforms
from torchvision.models import detection as detection_models
from torchvision.transforms.functional import to_tensor

from PIL import Image
import ssl
ssl._create_default_https_context = ssl._create_unverified_context

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

import roboflow_age


# ============================================================
# PATHS
# ============================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

MODEL_DIR = os.path.join(
    BASE_DIR,
    "model"
)

MODEL_PATH = os.path.join(
    MODEL_DIR,
    "efficientnet_b0_58_breeds_final.pt"
)

CLASS_NAMES_PATH = os.path.join(
    MODEL_DIR,
    "class_names.json"
)

CONFIG_PATH = os.path.join(
    MODEL_DIR,
    "config.json"
)

MILK_MODEL_PATH = os.path.join(
    BASE_DIR,
    "milk_yield_prediction_model.pkl"
)

MILK_FEATURES = [
    "Breed",
    "Age_Months",
    "Weight_kg",
    "Parity",
    "Lactation_Stage",
    "Days_in_Milk",
    "Feed_Type",
    "Feed_Quantity_kg",
    "Water_Intake_L",
    "Grazing_Duration_hrs",
    "Rumination_Time_hrs",
    "Resting_Hours",
    "Ambient_Temperature_C",
    "Humidity_percent",
    "Season",
    "Housing_Score",
    "Previous_Week_Avg_Yield",
    "Body_Condition_Score",
    "Milking_Interval_hrs",
]


# ============================================================
# LOAD CLASS NAMES
# ============================================================

with open(
    CLASS_NAMES_PATH,
    "r",
    encoding="utf-8"
) as f:

    class_info = json.load(f)


CLASS_NAMES = class_info["class_names"]

NUM_CLASSES = len(CLASS_NAMES)


# ============================================================
# LOAD CONFIG
# ============================================================

with open(
    CONFIG_PATH,
    "r",
    encoding="utf-8"
) as f:

    config = json.load(f)


IMAGE_SIZE = tuple(
    config.get(
        "image_size",
        [224, 224]
    )
)

CONFIDENCE_THRESHOLD = config.get(
    "confidence_threshold",
    0.60
)


# ============================================================
# FASTAPI
# ============================================================

app = FastAPI(
    title="Indian Cattle Breed Classifier API",
    description="EfficientNetB0 cattle breed classification API",
    version="1.0.0"
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,

    allow_origins=["*"],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"]
)


# ============================================================
# LOAD MODEL
# ============================================================

print("Loading cattle breed model...")

checkpoint = torch.load(
    MODEL_PATH,
    map_location="cpu",
    weights_only=False
)

if not isinstance(checkpoint, dict) or "model_state_dict" not in checkpoint:
    raise RuntimeError(
        "The cattle breed model is not a supported PyTorch checkpoint."
    )

if checkpoint.get("num_classes") != NUM_CLASSES:
    raise RuntimeError(
        "The cattle breed model class count does not match class_names.json."
    )

breed_model = models.efficientnet_b0(
    weights=None
)
breed_model.classifier[1] = torch.nn.Linear(
    breed_model.classifier[1].in_features,
    NUM_CLASSES
)
breed_model.load_state_dict(
    checkpoint["model_state_dict"]
)
breed_model.eval()

breed_preprocess = transforms.Compose(
    [
        transforms.Resize(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225]
        )
    ]
)

print("Model loaded successfully.")


# ============================================================
# LOAD MILK YIELD MODEL
# ============================================================

milk_model = None
milk_model_load_error = None
milk_category_values = {}

try:
    print("Loading milk yield model...")
    milk_model = joblib.load(MILK_MODEL_PATH)
    if list(getattr(milk_model, "feature_names_in_", [])) != MILK_FEATURES:
        raise RuntimeError(
            "Milk model feature names do not match the expected schema."
        )

    categorical_transformer = (
        milk_model.named_steps["preprocessor"]
        .named_transformers_["cat"]
        .named_steps["encoder"]
    )
    milk_category_values = {
        field: set(categories)
        for field, categories in zip(
            ["Breed", "Lactation_Stage", "Feed_Type", "Season"],
            categorical_transformer.categories_,
        )
    }
    print("Milk yield model loaded successfully.")
except Exception as exc:
    milk_model_load_error = str(exc)
    print("Milk yield model unavailable:", repr(exc))


class MilkAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    Breed: str = Field(min_length=1)
    Age_Months: float = Field(ge=0)
    Weight_kg: float = Field(gt=0)
    Parity: int = Field(ge=0)
    Lactation_Stage: str = Field(min_length=1)
    Days_in_Milk: float = Field(ge=0)
    Feed_Type: str = Field(min_length=1)
    Feed_Quantity_kg: float = Field(ge=0)
    Water_Intake_L: float = Field(ge=0)
    Grazing_Duration_hrs: float = Field(default=4, ge=0)
    Rumination_Time_hrs: float = Field(default=8, ge=0)
    Resting_Hours: float = Field(default=10, ge=0)
    Ambient_Temperature_C: float = 28
    Humidity_percent: float = Field(default=65, ge=0, le=100)
    Season: str = Field(min_length=1)
    Housing_Score: float = Field(default=8, ge=0, le=10)
    Previous_Week_Avg_Yield: float = Field(default=10, ge=0)
    Body_Condition_Score: float = Field(ge=1, le=5)
    Milking_Interval_hrs: float = Field(default=12, gt=0)


# ============================================================
# LOAD OOD MODEL
# ============================================================

# COCO object detector used only to confirm a cow/buffalo is in the photo.
# COCO has a dedicated "cow" class (separate from sheep, horse, etc.), unlike
# ImageNet where Indian zebu cattle are often labelled "ram" or "camel".
print("Loading cattle detection model (SSDLite COCO)...")
_ood_weights = detection_models.SSDLite320_MobileNet_V3_Large_Weights.COCO_V1
ood_model = detection_models.ssdlite320_mobilenet_v3_large(weights=_ood_weights).eval()
COCO_COW_LABEL = _ood_weights.meta["categories"].index("cow")
CATTLE_DETECTION_THRESHOLD = 0.5
print("Cattle detection model loaded.")


# ============================================================
# GRAD-CAM LAYER
# ============================================================

# ============================================================
# PREPROCESS
# ============================================================

def preprocess_image(image):

    image = image.convert(
        "RGB"
    )

    image = image.resize(
        IMAGE_SIZE,
        Image.Resampling.LANCZOS
    )

    array = np.asarray(
        image
    ).astype(
        np.float32
    )

    return array


# ============================================================
# GRAD-CAM
# ============================================================

def generate_gradcam(
    image,
    class_index
):

    image_rgb = image.convert("RGB")
    input_tensor = breed_preprocess(image_rgb).unsqueeze(0)
    activations = []
    gradients = []

    target_layer = breed_model.features[-1]

    def save_activation(_module, _input, output):
        activations.append(output)

    def save_gradient(_module, _gradient_input, gradient_output):
        gradients.append(gradient_output[0])

    forward_handle = target_layer.register_forward_hook(save_activation)
    backward_handle = target_layer.register_full_backward_hook(save_gradient)

    try:
        breed_model.zero_grad()
        predictions = breed_model(input_tensor)
        predictions[0, class_index].backward()
    finally:
        forward_handle.remove()
        backward_handle.remove()

    if not activations or not gradients:
        raise RuntimeError("Grad-CAM activations or gradients are unavailable.")

    pooled_gradients = gradients[0].mean(dim=(2, 3), keepdim=True)
    heatmap = (activations[0] * pooled_gradients).sum(dim=1).squeeze(0)
    heatmap = torch.relu(heatmap)
    max_value = heatmap.max().detach()

    if float(max_value) > 0:
        heatmap = heatmap / max_value

    heatmap = heatmap.detach().numpy()


    # --------------------------------------------------------
    # Resize
    # --------------------------------------------------------

    heatmap_image = Image.fromarray(
        np.uint8(
            heatmap * 255
        )
    )


    heatmap_image = heatmap_image.resize(
        image_rgb.size,
        Image.Resampling.BILINEAR
    )


    # --------------------------------------------------------
    # Color map
    # --------------------------------------------------------

    import matplotlib.cm as cm

    heatmap_array = np.asarray(
        heatmap_image
    ).astype(
        np.float32
    ) / 255.0


    colored_heatmap = cm.jet(
        heatmap_array
    )[:, :, :3]


    colored_heatmap = (
        colored_heatmap * 255
    ).astype(
        np.uint8
    )


    # --------------------------------------------------------
    # Overlay
    # --------------------------------------------------------

    original = np.asarray(
        image_rgb
    ).astype(
        np.float32
    )


    overlay = (
        0.55 * original
        +
        0.45 * colored_heatmap
    )


    overlay = np.clip(
        overlay,
        0,
        255
    ).astype(
        np.uint8
    )


    return Image.fromarray(
        overlay
    )


# ============================================================
# BASE64
# ============================================================

def image_to_base64(image):

    buffer = io.BytesIO()

    image.save(
        buffer,
        format="JPEG",
        quality=90
    )

    return base64.b64encode(
        buffer.getvalue()
    ).decode(
        "utf-8"
    )


# ============================================================
# ROOT
# ============================================================

@app.get("/")
def root():

    return {
        "message":
            "Indian Cattle Breed Classifier API",

        "status":
            "running",

        "classes":
            NUM_CLASSES,

        "image_size":
            IMAGE_SIZE,

        "model":
            "EfficientNetB0"
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "model_loaded": True,
        "classes": NUM_CLASSES
    }


# ============================================================
# MILK YIELD ANALYSIS
# ============================================================

@app.post("/api/milk-analysis")
def milk_analysis(request: MilkAnalysisRequest):

    if milk_model is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Milk yield model is unavailable."
                + (
                    f" {milk_model_load_error}"
                    if milk_model_load_error
                    else ""
                )
            ),
        )

    request_data = request.model_dump()

    for field_name, allowed_values in milk_category_values.items():
        if request_data[field_name] not in allowed_values:
            allowed = ", ".join(sorted(allowed_values))
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Invalid value for {field_name}. "
                    f"Expected one of: {allowed}"
                ),
            )

    input_dataframe = pd.DataFrame(
        [[request_data[field] for field in MILK_FEATURES]],
        columns=MILK_FEATURES,
    )

    try:
        prediction = float(milk_model.predict(input_dataframe)[0])
    except Exception as exc:
        print("Milk prediction error:", repr(exc))
        raise HTTPException(
            status_code=500,
            detail="Milk yield prediction failed.",
        ) from exc

    if not np.isfinite(prediction):
        raise HTTPException(
            status_code=500,
            detail="Milk yield model returned an invalid prediction.",
        )

    return {
        "success": True,
        "milk_yield_l": round(prediction, 2),
    }


# ============================================================
# DENTAL AGE ESTIMATION (ROBOFLOW WORKFLOW)
# ============================================================

@app.post("/api/age-estimation")
def age_estimation(file: UploadFile = File(...)):

    if file.content_type not in ("image/jpeg", "image/jpg", "image/png", "image/webp"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a JPG, PNG or WEBP image.",
        )

    try:
        image = Image.open(io.BytesIO(file.file.read())).convert("RGB")
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a readable image.",
        ) from exc

    try:
        output = roboflow_age.run_workflow(image)
    except roboflow_age.RoboflowNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except roboflow_age.RoboflowRequestFailed as exc:
        print("Roboflow error:", repr(exc))
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return roboflow_age.summarize(output)


# ============================================================
# CATTLE OOD DETECTION
# ============================================================

def is_cattle(image):

    with torch.no_grad():
        detections = ood_model([to_tensor(image.convert("RGB"))])[0]

    return any(
        int(label) == COCO_COW_LABEL and float(score) >= CATTLE_DETECTION_THRESHOLD
        for label, score in zip(detections["labels"], detections["scores"])
    )


# ============================================================
# PREDICT
# ============================================================

@app.post("/predict")
async def predict(
    file: UploadFile = File(...)
):

    # --------------------------------------------------------
    # Validate file
    # --------------------------------------------------------

    allowed_types = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp"
    ]


    if file.content_type not in allowed_types:

        raise HTTPException(
            status_code=400,
            detail=(
                "Please upload a JPG, PNG "
                "or WEBP image."
            )
        )


    try:

        # ----------------------------------------------------
        # Read image
        # ----------------------------------------------------

        contents = await file.read()


        image = Image.open(
            io.BytesIO(contents)
        ).convert(
            "RGB"
        )


        # ----------------------------------------------------
        # OOD Validation
        # ----------------------------------------------------

        if not is_cattle(image):
            
            return {
                "success": False,
                "is_cattle": False,
                "message": "No cattle detected. Please upload a clear image of a cow."
            }


        # ----------------------------------------------------
        # Prediction
        # ----------------------------------------------------

        image_array = preprocess_image(
            image
        )


        with torch.no_grad():
            probabilities = torch.softmax(
                breed_model(
                    breed_preprocess(image)
                    .unsqueeze(0)
                ),
                dim=1
            )[0].numpy()


        # ----------------------------------------------------
        # Top 5
        # ----------------------------------------------------

        top_indices = np.argsort(
            probabilities
        )[::-1][:5]


        predicted_index = int(
            top_indices[0]
        )


        predicted_breed = (
            CLASS_NAMES[
                predicted_index
            ]
        )


        confidence = float(
            probabilities[
                predicted_index
            ]
        )


        top5 = []


        for index in top_indices:

            top5.append(
                {
                    "rank":
                        len(top5) + 1,

                    "breed":
                        CLASS_NAMES[
                            int(index)
                        ],

                    "confidence":
                        round(
                            float(
                                probabilities[
                                    index
                                ]
                            ),
                            6
                        ),

                    "confidence_percent":
                        round(
                            float(
                                probabilities[
                                    index
                                ]
                            ) * 100,
                            2
                        )
                }
            )


        # ----------------------------------------------------
        # Grad-CAM
        # ----------------------------------------------------

        gradcam = generate_gradcam(
            image,
            predicted_index
        )


        gradcam_base64 = (
            image_to_base64(
                gradcam
            )
        )


        # ----------------------------------------------------
        # Response
        # ----------------------------------------------------

        return {

            "success": True,

            "breed":
                predicted_breed,

            "confidence":
                round(
                    confidence,
                    6
                ),

            "confidence_percent":
                round(
                    confidence * 100,
                    2
                ),

            "status":
                (
                    "Confident Prediction"
                    if confidence >=
                    CONFIDENCE_THRESHOLD
                    else
                    "Low Confidence"
                ),

            "top5":
                top5,

            "gradcam":
                (
                    "data:image/jpeg;base64,"
                    +
                    gradcam_base64
                ),

            "model":
                "EfficientNetB0",

            "num_classes":
                NUM_CLASSES

        }


    except Exception as e:

        print(
            "Prediction error:",
            repr(e)
        )

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )