const BRAND_COLOR = "#4b4336";
const LIGHT_GREEN = "#d8cdb5";
const TEXT_COLOR = "#111827";
const MUTED_COLOR = "#6b7280";

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawHeader(ctx, width, subtitle) {
  ctx.fillStyle = BRAND_COLOR;
  ctx.fillRect(0, 0, width, 90);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px Inter, Arial";
  ctx.fillText("PashuPehchan", 28, 38);
  ctx.font = "13px Inter, Arial";
  ctx.fillStyle = "#e6cf8f";
  ctx.fillText(subtitle, 28, 62);
  const now = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  ctx.fillStyle = "#e6cf8f";
  ctx.font = "11px Inter, Arial";
  ctx.textAlign = "right";
  ctx.fillText(now, width - 24, 62);
  ctx.textAlign = "left";
}

function drawFooter(ctx, width, height) {
  ctx.fillStyle = BRAND_COLOR;
  ctx.fillRect(0, height - 34, width, 34);
  ctx.fillStyle = "#e6cf8f";
  ctx.font = "10px Inter, Arial";
  ctx.textAlign = "center";
  ctx.fillText("PashuPehchan · AI-Based Cattle & Buffalo Breed Identification · IPD Project 2025–26", width / 2, height - 12);
  ctx.textAlign = "left";
}

function drawLabelValue(ctx, label, value, x, y, valueColor) {
  ctx.fillStyle = MUTED_COLOR;
  ctx.font = "12px Inter, Arial";
  ctx.fillText(label, x, y);
  ctx.fillStyle = valueColor || TEXT_COLOR;
  ctx.font = "bold 14px Inter, Arial";
  ctx.fillText(value, x, y + 20);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  let line = "", lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word; y += lineHeight; lines += 1;
      if (lines >= maxLines - 1) break;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function triggerDownload(canvas, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  link.remove();
}

const slug = (name) => String(name || "breed").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/**
 * summary: { name, type, origin, description, confidence, top5: [{rank, breed, confidence}], gradcam }
 * Every field except name is optional.
 */
export async function downloadBreedSummary(summary) {
  const { name, type, origin, description, confidence, top5 = [], gradcam } = summary;
  const heatmap = await loadImage(gradcam);

  const W = 760, H = 560;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8f5ee";
  ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, W, "Breed Detection Summary");

  ctx.fillStyle = BRAND_COLOR;
  ctx.font = "bold 28px Inter, Arial";
  ctx.fillText(name, 28, 140);
  ctx.fillStyle = MUTED_COLOR;
  ctx.font = "14px Inter, Arial";
  ctx.fillText(type || "", 28, 164);

  if (confidence != null) {
    ctx.fillStyle = "#6f5727";
    ctx.font = "bold 15px Inter, Arial";
    ctx.textAlign = "right";
    ctx.fillText(`Confidence: ${Number(confidence).toFixed(2)}%`, W - 28, 140);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = LIGHT_GREEN;
  ctx.fillRect(28, 180, W - 56, 1);

  drawLabelValue(ctx, "Animal Type", type || "—", 28, 204);
  drawLabelValue(ctx, "Origin", origin || "Unknown", 220, 204);

  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "13px Inter, Arial";
  let y = wrapText(ctx, description, 28, 262, W - 56, 18, 3) + 10;

  // Top-5 predictions (left column)
  const colW = heatmap ? 360 : W - 56;
  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "bold 14px Inter, Arial";
  ctx.fillText("Top 5 predictions", 28, y);
  let rowY = y + 24;
  for (const item of top5.slice(0, 5)) {
    const pct = Number(item.confidence) || 0;
    ctx.fillStyle = TEXT_COLOR;
    ctx.font = "13px Inter, Arial";
    ctx.fillText(`${item.rank}. ${String(item.breed).replace(/_/g, " ")}`, 28, rowY);
    ctx.textAlign = "right";
    ctx.font = "bold 13px Inter, Arial";
    ctx.fillText(`${pct.toFixed(2)}%`, 28 + colW, rowY);
    ctx.textAlign = "left";
    ctx.fillStyle = "#eee7d7";
    drawRoundRect(ctx, 28, rowY + 7, colW, 6, 3); ctx.fill();
    ctx.fillStyle = "#6f5727";
    drawRoundRect(ctx, 28, rowY + 7, Math.max(6, (colW * Math.min(pct, 100)) / 100), 6, 3); ctx.fill();
    rowY += 36;
  }

  // Grad-CAM (right column)
  if (heatmap) {
    const boxX = 420, boxY = y - 14, boxW = W - 28 - boxX, boxH = H - 50 - boxY;
    ctx.fillStyle = TEXT_COLOR;
    ctx.font = "bold 14px Inter, Arial";
    ctx.fillText("Model attention (Grad-CAM)", boxX, y);
    const scale = Math.min(boxW / heatmap.width, (boxH - 24) / heatmap.height);
    const dw = heatmap.width * scale, dh = heatmap.height * scale;
    ctx.drawImage(heatmap, boxX + (boxW - dw) / 2, y + 12, dw, dh);
  }

  drawFooter(ctx, W, H);
  triggerDownload(canvas, `breed-${slug(name)}-summary.png`);
}

export function downloadMilkSummary(breed, milkData, source) {
  const W = 720, H = 400;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8f5ee";
  ctx.fillRect(0, 0, W, H);

  drawHeader(ctx, W, "Predicted Milk Yield Summary");

  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "bold 18px Inter, Arial";
  ctx.fillText("PREDICTED MILK YIELD", 28, 138);

  ctx.font = "bold 24px Inter, Arial";
  ctx.fillStyle = BRAND_COLOR;
  ctx.fillText(`${breed.name} ${breed.type}`, 28, 174);
  ctx.font = "12px Inter, Arial";
  ctx.fillStyle = MUTED_COLOR;
  ctx.fillText(`Source: ${source}`, 28, 196);

  ctx.fillStyle = "#d8cdb5";
  ctx.fillRect(28, 210, W - 56, 1);

  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "bold 14px Inter, Arial";
  ctx.fillText("MODEL OUTPUT", 28, 234);

  drawLabelValue(ctx, "Predicted Milk Yield", `${milkData.toFixed(2)} L/day`, 28, 252, BRAND_COLOR);

  ctx.fillStyle = "#d8cdb5";
  ctx.fillRect(28, 310, W - 56, 1);

  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "bold 14px Inter, Arial";
  ctx.fillText("REMARKS", 28, 334);
  ctx.fillStyle = MUTED_COLOR;
  ctx.font = "12px Inter, Arial";
  ctx.fillText("This file contains only the milk-yield prediction from the trained model.", 28, 356);

  drawFooter(ctx, W, H);

  triggerDownload(canvas, `milk-${slug(breed.name)}-summary.png`);
}
