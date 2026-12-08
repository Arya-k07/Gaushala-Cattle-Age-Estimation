FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TORCH_HOME=/opt/torch

WORKDIR /app

# libgomp1 is needed by torch/scikit-learn; no other system libs required.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# CPU-only torch (the default wheel pulls ~2 GB of CUDA libs Render can't use).
COPY requirements.txt .
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu \
        torch torchvision \
    && pip install -r requirements.txt

# Bake the COCO detector weights (used by the not-a-cattle check) into the
# image so startup doesn't depend on a network download.
RUN python -c "from torchvision.models import detection as d; d.ssdlite320_mobilenet_v3_large(weights=d.SSDLite320_MobileNet_V3_Large_Weights.COCO_V1)"

COPY . .

# Render injects $PORT (default 10000).
EXPOSE 10000
CMD ["sh", "-c", "uvicorn app1:app --host 0.0.0.0 --port ${PORT:-10000}"]
