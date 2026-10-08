import { useMemo } from 'react';
import * as THREE from 'three';

// Shared by the solar farm and the house scene.

/** Photovoltaic cell pattern drawn once on a canvas. */
export const usePanelTexture = () =>
  useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 210;
    const ctx = canvas.getContext('2d')!;

    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#16335c');
    bg.addColorStop(0.55, '#0c1f3d');
    bg.addColorStop(1, '#1d4275');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cols = 10;
    const rows = 6;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    ctx.strokeStyle = 'rgba(160, 196, 235, 0.55)';
    ctx.lineWidth = 2;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, canvas.height);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(canvas.width, r * ch);
      ctx.stroke();
    }
    // Thin busbars across each cell.
    ctx.strokeStyle = 'rgba(200, 220, 245, 0.18)';
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (const f of [0.33, 0.66]) {
        ctx.beginPath();
        ctx.moveTo(0, r * ch + ch * f);
        ctx.lineTo(canvas.width, r * ch + ch * f);
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);
