import { DEFAULTS, loadSettings, saveSettings } from './settings.js';
import { formatPrefix } from './numbering.js';

const $ = (id) => document.getElementById(id);
const topSel = $('topLevel');
const depthSel = $('depth');
const levelsBody = $('levels');
const checkboxes = [
  'restartOnHigherHeading', 'forceLeftAlign', 'removeNativeLists', 'autoMode',
  'captionsEnabled', 'referencesEnabled',
];

function updateCaptionExamples() {
  const label = $('captionLabels').value.split(',')[0]?.trim() || 'Figure';
  const sep = $('captionSeparator').value || ': ';
  $('exDoc').textContent = `${label} 1${sep}… ${label} 2${sep}… ${label} 3${sep}…`;
  $('exChap').textContent = `${label} 1.1${sep}… ${label} 2.1${sep}… ${label} 2.2${sep}…`;
}

let templates = [...DEFAULTS.templates];

for (let h = 1; h <= 6; h++) topSel.add(new Option(`Heading ${h}`, h));

function fillDepth(selected) {
  const max = 7 - Number(topSel.value);
  depthSel.innerHTML = '';
  for (let d = 1; d <= max; d++) depthSel.add(new Option(String(d), d));
  depthSel.value = String(Math.min(selected, max));
}

function examplePrefix(level, template) {
  // Example: second item at each level, e.g. level 3 -> 2.2.2
  return formatPrefix(template, Array(level + 1).fill(2));
}

function renderLevels() {
  const top = Number(topSel.value);
  const depth = Number(depthSel.value);
  levelsBody.innerHTML = '';
  for (let k = 0; k < depth; k++) {
    const tr = document.createElement('tr');
    const input = Object.assign(document.createElement('input'), { type: 'text', value: templates[k] });
    const preview = document.createElement('td');
    preview.className = 'preview';
    const update = () => {
      templates[k] = input.value;
      preview.textContent = `${examplePrefix(k, input.value)}Title`;
    };
    input.addEventListener('input', update);
    const styleCell = document.createElement('td');
    styleCell.textContent = `Heading ${top + k}`;
    const inputCell = document.createElement('td');
    inputCell.append(input);
    tr.append(styleCell, inputCell, preview);
    levelsBody.append(tr);
    update();
  }
}

const s = await loadSettings();
templates = [...s.templates];
topSel.value = String(s.topLevel);
fillDepth(s.depth);
for (const id of checkboxes) $(id).checked = s[id];
$('autoDelaySec').value = s.autoDelaySec;
$('captionLabels').value = s.captionLabels;
$('captionSeparator').value = s.captionSeparator;
document.querySelector(`input[name=captionMode][value=${s.captionMode}]`).checked = true;
for (const id of ['captionLabels', 'captionSeparator']) $(id).addEventListener('input', updateCaptionExamples);
updateCaptionExamples();
renderLevels();

topSel.addEventListener('change', () => {
  fillDepth(Number(depthSel.value));
  renderLevels();
});
depthSel.addEventListener('change', renderLevels);

$('save').addEventListener('click', async () => {
  const partial = {
    topLevel: Number(topSel.value),
    depth: Number(depthSel.value),
    templates,
    autoDelaySec: Number($('autoDelaySec').value),
    captionLabels: $('captionLabels').value,
    captionSeparator: $('captionSeparator').value,
    captionMode: document.querySelector('input[name=captionMode]:checked')?.value || 'document',
  };
  for (const id of checkboxes) partial[id] = $(id).checked;
  await saveSettings(partial);
  $('status').textContent = 'Saved. Run "Renumber now" to apply to a document.';
  $('status').className = 'status ok';
});
