// ============================================================================
// 控制面板：布料/风力/光照按钮、状态面板
// ============================================================================
import { FABRICS, WIND_PRESETS, LIGHTING } from './config.js';

const $ = (id) => document.getElementById(id);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export function initUI() {
  const fabricWrap = $('fabric-btns');
  FABRICS.forEach((f, i) => {
    const b = document.createElement('button');
    b.className = 'btn' + (i === 0 ? ' active' : '');
    b.dataset.fabric = f.id;
    b.innerHTML = '<span class="swatch" style="background:' + hex(f.color) + '"></span>' + f.zh;
    b.title = f.zh + ' ' + f.en;
    fabricWrap.appendChild(b);
  });

  const windWrap = $('wind-presets');
  WIND_PRESETS.forEach((w, i) => {
    const b = document.createElement('button');
    b.className = 'btn' + (i === 0 ? ' active' : '');
    b.dataset.wind = w.id;
    b.textContent = w.zh;
    b.title = w.zh + ' ' + w.en;
    windWrap.appendChild(b);
  });

  const lightWrap = $('lighting-btns');
  LIGHTING.forEach((l, i) => {
    const b = document.createElement('button');
    b.className = 'btn' + (i === 0 ? ' active' : '');
    b.dataset.light = l.id;
    b.textContent = l.zh;
    b.title = l.zh + ' ' + l.en;
    lightWrap.appendChild(b);
  });

  return {
    els: {
      fabricBtns: [...fabricWrap.querySelectorAll('button')],
      windPresets: [...windWrap.querySelectorAll('button')],
      lightingBtns: [...lightWrap.querySelectorAll('button')],
      interactBtns: [...document.querySelectorAll('#interact-btns .btn')],
      windStrength: $('wind-strength'),
      windGust: $('wind-gust'),
      windAzimuth: $('wind-azimuth'),
      windStrengthV: $('wind-strength-v'),
      windGustV: $('wind-gust-v'),
      windAzimuthV: $('wind-azimuth-v'),
      shadowToggle: $('shadow-toggle'),
      exposure: $('exposure'),
      exposureV: $('exposure-v'),
      statFps: $('stat-fps'),
      statFabric: $('stat-fabric'),
      statWind: $('stat-wind'),
      statLight: $('stat-light'),
      statParticles: $('stat-particles'),
      loading: $('loading'),
    },
    setStatus({ fps, fabricZh, fabricEn, wind, lightZh, lightEn, particles }) {
      this.els.statFps.textContent = fps ? Math.round(fps) + ' fps' : '—';
      this.els.statFabric.textContent = fabricZh + ' ' + fabricEn;
      this.els.statWind.textContent = wind.toFixed(2);
      this.els.statLight.textContent = lightZh + ' ' + lightEn;
      this.els.statParticles.textContent = String(particles);
    },
  };
}
