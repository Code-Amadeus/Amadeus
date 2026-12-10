const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../render/web/wallpaper_scene.js'), 'utf8');
const start = source.indexOf('layout(bounds) {');
const end = source.indexOf('updateVisibility() {', start);

// A text stand-in that wraps like PIXI.Text: about 0.55 em per character.
function subtitle(chars) {
  const text = { style: {}, get height() {
    const perLine = Math.max(1, Math.floor(this.style.wordWrapWidth / (this.style.fontSize * 0.55)));
    return Math.ceil(chars / perLine) * this.style.lineHeight;
  } };
  const code = `({ _aspect: 2564 / 430, container: {}, frame: { texture: { valid: true } }, text: null,
    ${source.slice(start, end)} })`;
  const s = vm.runInNewContext(code, {});
  s.text = text;
  return s;
}

// chars: an English line plus its Japanese line, as the wallpaper shows them.
for (const [label, bounds, chars] of [['1080p CRT', { x: 760, y: 180, width: 560, height: 430 }, 160],
                                      ['small CRT', { x: 0, y: 0, width: 300, height: 240 }, 100]]) {
  test(`${label}: a long two-language caption stays inside its frame`, () => {
    const s = subtitle(chars);
    s.layout(bounds);
    assert.ok(s.text.height + s.text.style.fontSize <= s.frame.height, 'text fits the frame');
    assert.ok(s.frame.y + s.frame.height <= bounds.y + bounds.height + 1e-9, 'frame stays on screen');
    assert.ok(s.frame.height <= bounds.height * 0.36 + 1e-9, 'frame leaves the character visible');
  });

  test(`${label}: a short caption keeps the frame art's proportions`, () => {
    const s = subtitle(12);
    s.layout(bounds);
    assert.ok(Math.abs(s.frame.width / s.frame.height - 2564 / 430) < 0.01);
  });
}
