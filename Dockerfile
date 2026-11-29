
# ============================================================
# RESPONDA - Single Container Production Dockerfile
# Frontend: React / Vite
# Backend: FastAPI
# AI: PyTorch + TorchXRayVision
# ============================================================

# STAGE 1: Build Frontend
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build


# STAGE 2: Backend + AI Models
FROM python:3.11-slim

WORKDIR /app

# ------------------------------------------------------------
# System dependencies
# ------------------------------------------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*


# ------------------------------------------------------------
# Install matching CPU-only PyTorch and TorchVision
# ------------------------------------------------------------
RUN pip install --no-cache-dir \
    torch==2.5.1+cpu \
    torchvision==0.20.1+cpu \
    --index-url https://download.pytorch.org/whl/cpu


# ------------------------------------------------------------
# Install backend requirements
# ------------------------------------------------------------
COPY backend/requirements.txt ./backend/requirements.txt

RUN pip install --no-cache-dir \
    -r backend/requirements.txt


# ------------------------------------------------------------
# Verify PyTorch, TorchVision and NMS compatibility
# Single-line Python command prevents indentation errors
# ------------------------------------------------------------
RUN python -c "import torch; import torchvision; from torchvision.ops import nms; boxes=torch.tensor([[0.,0.,10.,10.],[1.,1.,9.,9.]]); scores=torch.tensor([0.9,0.8]); result=nms(boxes,scores,0.5); import torchxrayvision as xrv; print('PyTorch:',torch.__version__); print('TorchVision:',torchvision.__version__); print('NMS test passed:',result); print('TorchXRayVision imported successfully')"


# ------------------------------------------------------------
# Download and cache AI model weights
# ------------------------------------------------------------
ENV TORCHXRAYVISION_HOME=/opt/xrv_cache
ENV TORCH_HOME=/opt/xrv_cache
ENV HOME=/opt/xrv_cache

RUN mkdir -p /opt/xrv_cache && python -c "import torchxrayvision as xrv; print('Downloading DenseNet-121...'); xrv.models.DenseNet(weights='densenet121-res224-all'); print('Downloading ResNetAE...'); xrv.autoencoders.ResNetAE(weights='101-elastic'); print('AI models downloaded successfully')"


# ------------------------------------------------------------
# Create non-root application user
# ------------------------------------------------------------
RUN useradd --uid 1000 --create-home --shell /bin/bash responda


# ------------------------------------------------------------
# Copy application files
# ------------------------------------------------------------
COPY --chown=1000:1000 backend/ ./backend/
COPY --chown=1000:1000 database/ ./database/

COPY --chown=1000:1000 --from=frontend-builder \
    /app/frontend/dist ./frontend/dist


# ------------------------------------------------------------
# Persistent storage directories
# ------------------------------------------------------------
RUN mkdir -p /app/data/uploads /opt/xrv_cache && \
    chown -R 1000:1000 /app/data /opt/xrv_cache


# ------------------------------------------------------------
# Production environment variables
# ------------------------------------------------------------
ENV APP_ENV=production
ENV PORT=7860
ENV PYTHONPATH=/app/backend

ENV DATABASE_URL=sqlite:////app/data/responda.db
ENV UPLOAD_DIR=/app/data/uploads

ENV HOME=/opt/xrv_cache
ENV TORCHXRAYVISION_HOME=/opt/xrv_cache
ENV TORCH_HOME=/opt/xrv_cache


# ------------------------------------------------------------
# Security and server configuration
# ------------------------------------------------------------
USER responda

EXPOSE 7860


# ------------------------------------------------------------
# Start FastAPI application
# ------------------------------------------------------------
CMD ["sh", "-c", "python database/seed.py && uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-7860}"]
