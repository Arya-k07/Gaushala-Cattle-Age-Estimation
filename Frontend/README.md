# PashuPehchan

PashuPehchan is an AI-assisted cattle and buffalo breed identification,
milk-yield and dental age estimation application for Indian livestock. The
project contains a React/Vite frontend and a FastAPI backend that runs the
trained breed classifier and calls a hosted Roboflow workflow for dental age
estimation.

## Features

- Upload or drag-and-drop a JPG, JPEG, PNG, or WEBP image.
- Reject non-cattle images: a COCO object detector (torchvision SSDLite) must
  find a cow in the photo before the breed classifier runs.
- Classify the uploaded animal with the PyTorch EfficientNet-B0 breed
  classifier (58 Indian cattle and buffalo breeds).
- Display confidence, prediction status, top-five predictions, and a Grad-CAM
  heatmap returned by the backend.
- Milk-yield form for animal, nutrition, environment, and lactation
  parameters. **No trained milk model is available yet**, so the frontend
  currently shows a placeholder estimate labelled "Frontend estimate".
- Dental age estimation from a teeth photo through a Roboflow workflow
  (returns an age category, not an exact age).
- Interface available in English, हिन्दी, मराठी, ગુજરાતી, తెలుగు, മലയാളം and
  தமிழ் (language selector in the top bar; the choice is remembered).
- Download breed and milk-analysis summaries as PNG files.
- Browse local information for 12 Indian cattle and buffalo breeds in the UI.
- Responsive layout with keyboard focus states and mobile navigation.

## Breeds described in the UI

The model recognises 58 breeds (see `Backend/model/class_names.json`). The UI
has descriptions for these 12:

| Cattle | Buffalo |
| --- | --- |
| Gir | Murrah |
| Sahiwal | Nili-Ravi |
| Tharparkar | Jaffarabadi |
| Red Sindhi | Surti |
| Kankrej | Bhadawari |
| Hariana | Pandharpuri |

## Project structure

```text
IPD!/
├── Backend/
│   ├── app1.py
│   ├── roboflow_age.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── tests/
│   └── model/
│       ├── efficientnet_b0_58_breeds_final.pt
│       ├── class_names.json
│       └── config.json
└── Frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── components/
        ├── i18n/            # en, hi, mr, gu, te, ml, ta dictionaries
        ├── data/breedData.js
        └── utils/downloadUtils.js
```

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer
- npm 9 or newer

The backend loads the breed model files from `Backend/model/` during startup;
without them the API will not start. `Backend/milk_yield_prediction_model.pkl`
is optional: it is not in the repository, and without it
`/api/milk-analysis` returns HTTP 503.

## Run locally

Open two terminals from the repository root.

### 1. Start the backend

```bash
cd Backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app1:app --reload --host 127.0.0.1 --port 8000
```

The API is available at `http://127.0.0.1:8000`. Interactive API
documentation is available at
`http://127.0.0.1:8000/docs`.

### 2. Start the frontend

```bash
cd Frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally
`http://localhost:5173`.

The frontend currently calls the backend directly at
`http://127.0.0.1:8000`. Start the backend on that address and port, or update
the two fetch URLs in
[`src/components/DetectionSection.jsx`](./src/components/DetectionSection.jsx)
when using a different deployment.

## Backend API

### `GET /health`

Returns a basic health response and the number of loaded breed classes (58).

### `POST /predict`

Accepts a multipart form upload with the field name `file`. Supported MIME
types are `image/jpeg`, `image/jpg`, `image/png`, and `image/webp`.

Successful responses include:

```json
{
  "success": true,
  "breed": "Gir",
  "confidence": 0.92,
  "confidence_percent": 92.0,
  "status": "Confident Prediction",
  "top5": [],
  "gradcam": "data:image/jpeg;base64,...",
  "model": "EfficientNetB0",
  "num_classes": 58
}
```

Before classifying, a torchvision SSDLite COCO detector must find a `cow`
with a score of at least 0.5 (COCO keeps sheep, horses and other animals in
separate classes). Otherwise the endpoint returns `success: false`,
`is_cattle: false`, and a user-facing message. Its weights (~13 MB) are
downloaded by torchvision on first start.

### `POST /api/milk-analysis`

Accepts JSON containing the 19 fields used by the trained model:
`Breed`, `Age_Months`, `Weight_kg`, `Parity`, `Lactation_Stage`,
`Days_in_Milk`, `Feed_Type`, `Feed_Quantity_kg`, `Water_Intake_L`,
`Grazing_Duration_hrs`, `Rumination_Time_hrs`, `Resting_Hours`,
`Ambient_Temperature_C`, `Humidity_percent`, `Season`, `Housing_Score`,
`Previous_Week_Avg_Yield`, `Body_Condition_Score`, and
`Milking_Interval_hrs`.

The response contains the model output in litres per day:

```json
{
  "success": true,
  "milk_yield_l": 8.42
}
```

Invalid values are reported as HTTP 422 responses. If the milk model cannot be
loaded, the endpoint reports HTTP 503 instead of returning a fabricated
result.

### `POST /api/age-estimation`

Dental age estimation through the hosted Roboflow workflow
`om-jadhav-yd4br/agge-laijp`. Accepts a multipart upload with the field name
`file` (JPG, PNG or WEBP photo of the animal's front teeth). The backend calls
Roboflow, so the API key is never sent to the browser.

Configure it by copying `Backend/.env.example` to `Backend/.env` and setting
`ROBOFLOW_API_KEY`. `.env` is git-ignored.

Successful responses include the top class, its confidence and every
detection:

```json
{
  "success": true,
  "status": "ok",
  "predicted_class": "4",
  "confidence": 0.87,
  "confidence_percent": 87.0,
  "detections": [{ "class": "4", "confidence": 0.87, "confidence_percent": 87.0, "box": {} }],
  "annotated_image": null,
  "model": "Roboflow workflow om-jadhav-yd4br/agge-laijp"
}
```

If the workflow returns nothing, the response has `success: false` with
`status` set to `no_workflow_output` (no model step is configured in the
workflow) or `no_detections` (no teeth found). A missing API key gives HTTP 503
and a Roboflow failure gives HTTP 502. The result is an age category, not an
exact age in years.

## Frontend commands

Run these commands from `Frontend/`:

```bash
npm run dev       # development server
npm run build     # production build
npm run preview   # preview the production build
npm run lint      # Oxlint checks
```

## Data and model notes

- Breed descriptions and displayed breed metrics are maintained in
  `src/data/breedData.js`.
- Breed image inference uses `Backend/model/efficientnet_b0_58_breeds_final.pt`
  (PyTorch) and `Backend/model/class_names.json`.
- Milk prediction would use `Backend/milk_yield_prediction_model.pkl` with the
  schema validated in `Backend/app1.py`. The file is not available, so the
  frontend shows a placeholder estimate instead of calling the endpoint.
- UI text lives in `src/i18n/`. `en.js` is the master list; every other
  language file must have the same keys. Missing keys fall back to English.
  Translations were machine-drafted and should be reviewed by native speakers.
  Breed names stay in English because they match the model's labels.
- Downloaded summaries are generated client-side with the HTML5 Canvas API.

## Academic project

This application was developed as an Industry Project (IPD), 2025–26, for
academic and demonstration use.
