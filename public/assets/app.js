import { correctChoices, decodeQuiz, describeAnswer, encodeQuiz, isCorrectAnswer, normalizeQuiz, questionFormats, quizId, readQuizAnswer, shortAnswerHint, vietnameseVocabularyTerm } from './quiz.js?v=10';
import { samples } from './samples.js?v=5';
import { enableQuizDrag } from './quiz-drag.js?v=5';
import { assembleLibraryFrames, createFramesFromToken, encodeLibraryTransfer, decodeLibraryTransfer, mergeLibraryBackup, parseLibraryBackup, parseLibraryFrame, MAX_BACKUP_BYTES, SINGLE_QR_LIMIT, validOrder } from './library-transfer.js?v=8';
import { createCloudQr, parseCloudQr, readCloudQr } from './cloud-transfer.js?v=1';
import { createQr, readQr } from './qr-vendor.js?v=1';

const glyphs = {
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  move: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 13h6m-2-2 2 2-2 2"/>',
  pin: '<path d="m16 3 5 5-3 1.5-2 4.5v2H8l-2-2 2-2 4.5-2 1.5-3ZM8 16l-5 5"/>',
  edit: '<path d="m15 5 4 4M4 20l1-5L16 4a2.1 2.1 0 0 1 3 3L8 18z"/>',
  sort: '<path d="M4 6h15M4 12h10M4 18h5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  translate: '<path d="M3 5h12m-6-3v3m2 0c-.5 5-3 8-7 10m2-7c1.5 2.5 3 4 6 5m0 8 4.5-10 4.5 10m-7.5-3h6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l4-4A4 4 0 0 0 14.5 4L12 6.5M14 11a4 4 0 0 0-6-.5l-4 4A4 4 0 0 0 9.5 20l2.5-2.5"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v3m-7 4h3m4 0v-1"/>',
  scan: '<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  moon: '<path d="M20.7 14.3A8.7 8.7 0 0 1 9.7 3.3a9 9 0 1 0 11 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  type: '<path d="m3 19 6-14 6 14M5 15h8m4-1a2.5 2.5 0 0 1 5 0v5m0-3h-2.5a1.5 1.5 0 0 0 0 3H22"/>',
  chart: '<path d="M4 4v16h16M8 15l4-5 4 2 4-6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 4H6a2 2 0 0 0-2 2v9"/>',
  repeat: '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>',
  file: '<path d="M7 3h7l5 5v13H5V3h2Zm7 0v6h5M8 13h8m-8 4h8"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>'
};

const icon = (name, size = 19) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + glyphs[name] + '</svg>';
const escaped = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const textKey = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');

const main = document.querySelector('#main');
const importDialog = document.querySelector('#import-dialog');
const importForm = document.querySelector('#import-form');
const importError = document.querySelector('#import-error');
const jsonFileInput = importForm.elements.jsonFile;
const importPayload = importForm.elements.payload;
const copyPromptLabel = importForm.querySelector('[data-copy-label]');
const folderDialog = document.querySelector('#folder-dialog');
const folderForm = document.querySelector('#folder-form');
const moveDialog = document.querySelector('#move-dialog');
const moveForm = document.querySelector('#move-form');
const transferDialog = document.querySelector('#transfer-dialog');
const transferStatus = document.querySelector('#transfer-status');
const transferVideo = document.querySelector('#transfer-video');
const transferCanvas = document.querySelector('#transfer-qr');
const transferProgress = document.querySelector('#transfer-progress');
const transferScanCount = document.querySelector('#transfer-scan-count');
const translationCacheKey = 'quiz-mo-translations-v1';
const translationBatchSize = 6;
const localTranslations = new Map();
const pendingTranslations = new Map();
const prefetchJobs = new Map();
try {
  for (const [key, value] of JSON.parse(localStorage.getItem(translationCacheKey) || '[]')) {
    if (typeof key === 'string') localTranslations.set(key, value);
  }
} catch {}
const sampleIds = new Set(samples.map(quiz => quiz.id));
const storageKey = 'quiz-mo-library-v1';
const sortOptions = { newest: 'Mới nhất', oldest: 'Cũ nhất', name: 'Tên A–Z', recent: 'Làm gần đây' };
const byName = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' });
const maxImportSize = Number(importPayload.maxLength);
let saved = new Map();
let hiddenSamples = new Set();
let progress = {};
let folders = new Map();
let quizDetails = new Map();
let sortOrder = 'newest';
let page = 'home';
let activeFolder = '';
let editingFolder = '';
let movingQuiz = '';
let search = '';
let attempt;
let meaningGrade = null;
let autoAdvanceTimer = null;
let pendingImport = 0;
let toastTimer;
let undoRemoval;
let dayTimer;

for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
const cancelQuizDrag = enableQuizDrag(main, document.querySelector('#quiz-drag-layer'),
  (id, destination) => destination.kind === 'trash' ? removeQuiz(id) : moveQuiz(id, destination.id));

function quizFolder(id) {
  const folderId = quizDetails.get(id)?.folderId;
  return folders.has(folderId) ? folderId : '';
}

function getQuiz(id) {
  return saved.get(id) || (!hiddenSamples.has(id) && samples.find(quiz => quiz.id === id));
}

function updateQuizDetails(id, changes) {
  quizDetails.set(id, { ...quizDetails.get(id), ...changes });
}

const validDate = value => Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000;

function loadStorage() {
  const quizzes = new Map();
  let storedProgress = {};
  let hidden = new Set();
  const storedFolders = new Map();
  const storedDetails = new Map();
  let storedSort = 'newest';
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for (const entry of data.quizzes || []) {
      try {
        if (typeof entry.id === 'string') quizzes.set(entry.id, { ...normalizeQuiz(entry), id: entry.id });
      } catch {}
    }
    if (data.progress && typeof data.progress === 'object') storedProgress = data.progress;
    if (Array.isArray(data.hiddenSamples)) hidden = new Set(data.hiddenSamples.filter(id => sampleIds.has(id)));
    if (Array.isArray(data.folders)) {
      for (const folder of data.folders) {
        if (typeof folder?.id === 'string' && folder.id && typeof folder.name === 'string' && folder.name.trim()) {
          storedFolders.set(folder.id, { id: folder.id, name: folder.name.trim().slice(0, 60) });
        }
      }
    }
    if (Array.isArray(data.quizDetails)) {
      for (const detail of data.quizDetails) {
        if (!detail || (!quizzes.has(detail.id) && !(sampleIds.has(detail.id) && !hidden.has(detail.id)))) continue;
        storedDetails.set(detail.id, {
          folderId: storedFolders.has(detail.folderId) ? detail.folderId : '',
          pinned: detail.pinned === true,
          createdAt: validDate(detail.createdAt) ? detail.createdAt : undefined,
          lastPlayedAt: validDate(detail.lastPlayedAt) ? detail.lastPlayedAt : undefined,
          lastOpenedAt: validDate(detail.lastOpenedAt) ? detail.lastOpenedAt : undefined
        });
      }
    }
    if (Object.hasOwn(sortOptions, data.sortOrder)) storedSort = data.sortOrder;
  } catch {}
  saved = quizzes;
  progress = storedProgress;
  hiddenSamples = hidden;
  folders = storedFolders;
  quizDetails = storedDetails;
  sortOrder = storedSort;
}
loadStorage();

function libraryData() {
  return {
    quizzes: [...saved.values()], progress, hiddenSamples: [...hiddenSamples], sortOrder,
    folders: [...folders.values()], quizDetails: [...quizDetails].map(([id, details]) => ({ id, ...details }))
  };
}

function storeLibrary() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(libraryData()));
    return true;
  } catch {
    notify('Bộ nhớ trình duyệt không lưu được thay đổi.');
    return false;
  }
}

function notify(message, undo = null) {
  const toast = document.querySelector('#toast');
  const undoButton = toast.querySelector('[data-undo-removal]');
  toast.querySelector('#toast-message').textContent = message;
  undoRemoval = undo;
  undoButton.hidden = !undo;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
    undoRemoval = null;
    undoButton.hidden = true;
  }, undo ? 9000 : 3600);
}

function removeQuiz(id) {
  const quiz = saved.get(id);
  const sample = sampleIds.has(id) && !hiddenSamples.has(id);
  if (!quiz && !sample) return false;
  const previousProgress = progress[id];
  const previousDetails = quizDetails.get(id);
  const savedIndex = [...saved.keys()].indexOf(id);
  const erase = () => {
    saved.delete(id);
    delete progress[id];
    quizDetails.delete(id);
    if (sample) hiddenSamples.add(id);
  };
  const restore = () => {
    if (quiz && !saved.has(id)) {
      const entries = [...saved];
      entries.splice(savedIndex, 0, [id, quiz]);
      saved = new Map(entries);
    }
    if (previousProgress && !progress[id]) progress[id] = previousProgress;
    if (previousDetails && !quizDetails.has(id)) quizDetails.set(id, previousDetails);
    if (sample) hiddenSamples.delete(id);
  };
  erase();
  if (!storeLibrary()) {
    restore();
    return false;
  }
  if (page === 'quiz') go('home');
  else if (document.querySelector('#cards')) {
    const restoreFocus = document.activeElement.closest('[data-quiz-card]')?.dataset.quizCard === id;
    updateCards();
    if (restoreFocus) (document.querySelector('#cards button') || main).focus({ preventScroll: true });
  }
  notify('Đã xóa quiz', () => {
    const currentSaved = new Map(saved);
    const currentProgress = { ...progress };
    const currentHidden = new Set(hiddenSamples);
    const currentDetails = new Map(quizDetails);
    restore();
    if (!storeLibrary()) {
      saved = currentSaved;
      progress = currentProgress;
      hiddenSamples = currentHidden;
      quizDetails = currentDetails;
      return;
    }
    if (document.querySelector('#cards')) updateCards();
    notify('Đã khôi phục quiz');
  });
  return true;
}

function changeFolders(change) {
  const previousFolders = new Map(folders);
  const previousDetails = new Map(quizDetails);
  change();
  if (storeLibrary()) return true;
  folders = previousFolders;
  quizDetails = previousDetails;
  return false;
}

function moveQuiz(id, destination) {
  const previous = quizFolder(id);
  if (!getQuiz(id) || destination === previous || (destination && !folders.has(destination))) return false;
  if (!changeFolders(() => updateQuizDetails(id, { folderId: destination }))) return false;
  updateCards();
  notify(destination ? 'Đã chuyển vào «' + folders.get(destination).name + '»' : 'Đã bỏ phân loại quiz', () => {
    if (!getQuiz(id) || quizFolder(id) !== destination) return;
    const folderId = folders.has(previous) ? previous : '';
    if (!changeFolders(() => updateQuizDetails(id, { folderId }))) return;
    if (document.querySelector('#cards')) updateCards();
    notify('Đã hoàn tác di chuyển');
  });
  return true;
}

function removeFolder() {
  const folder = folders.get(activeFolder);
  if (!folder) return;
  const members = [...quizDetails.keys()].filter(id => quizFolder(id) === folder.id);
  if (!changeFolders(() => {
    folders.delete(folder.id);
    for (const id of members) updateQuizDetails(id, { folderId: '' });
  })) return;
  openFolder('');
  notify(members.length ? 'Đã xóa thư mục và giữ lại quiz trong thư viện' : 'Đã xóa thư mục', () => {
    if (!changeFolders(() => {
      folders.set(folder.id, folder);
      for (const id of members) {
        if (getQuiz(id) && !quizFolder(id)) updateQuizDetails(id, { folderId: folder.id });
      }
    })) return;
    if (page === 'home') openFolder(folder.id);
    notify('Đã khôi phục thư mục');
  });
}

function openFolder(id) {
  if (id && !folders.has(id)) return;
  cancelQuizDrag();
  const libraryTop = document.querySelector('.library').getBoundingClientRect().top + window.scrollY;
  activeFolder = id;
  search = '';
  renderLibrary();
  const heading = document.querySelector('#library-heading');
  heading.focus({ preventScroll: true });
  // Keep the list in view when the hero returns after leaving a folder.
  if (!id && libraryTop < window.scrollY + 60) heading.scrollIntoView({ block: 'start' });
  else if (id) window.scrollTo({ top: 0 });
}

function openFolderEditor(id = '') {
  editingFolder = id;
  const folder = folders.get(id);
  folderForm.elements.folderName.value = folder?.name || '';
  folderForm.querySelector('#folder-title').textContent = folder ? 'Đổi tên thư mục' : 'Tạo thư mục';
  folderForm.querySelector('#folder-error').hidden = true;
  folderDialog.showModal();
}

function openMoveDialog(id) {
  const quiz = getQuiz(id);
  if (!quiz) return;
  movingQuiz = id;
  moveForm.querySelector('#destination-menu').innerHTML = picker('destination', 'Thư mục đích',
    [['', 'Không gắn thư mục'], ...sortedFolders().map(folder => [folder.id, folder.name])], quizFolder(id));
  moveForm.querySelector('#move-quiz-name').textContent = quiz.title;
  moveForm.querySelector('#pin-label').textContent = quizDetails.get(id)?.pinned ? 'Bỏ ghim' : 'Ghim quiz';
  moveForm.querySelector('#move-error').hidden = true;
  moveDialog.showModal();
}

async function copyText(text, container = document.body) {
  let copied = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.className = 'clipboard-helper';
    container.append(field);
    field.select();
    try { copied = document.execCommand('copy'); }
    catch { copied = false; }
    finally { field.remove(); }
  }
  return copied;
}

async function copyWithNotice(text) {
  notify(await copyText(text) ? 'Đã sao chép' : 'Trình duyệt không cho phép sao chép.');
}

function eyebrow(label) {
  return '<span class="eyebrow"><i></i>' + label + '</span>';
}

function card(quiz) {
  const result = progress[quiz.id]?.best;
  const status = Number.isInteger(result) ? 'Điểm cao nhất ' + result + '/' + quiz.questions.length
    : sampleIds.has(quiz.id) ? 'Bài mẫu' : 'Đã lưu';
  const details = quizDetails.get(quiz.id);
  const folderId = quizFolder(quiz.id);
  const title = escaped(quiz.title);
  const id = escaped(quiz.id);
  const folderLabel = !activeFolder && search.trim() && folderId
    ? '<span class="card-location" title="' + escaped(folders.get(folderId).name) + '">' + icon('folder', 14) + escaped(folders.get(folderId).name) + '</span>' : '';
  return '<article class="quiz-card glass" data-quiz-card="' + id + '" data-current-folder="' + escaped(folderId) + '"><div class="card-top"><div class="subject-icon">' + icon(quiz.icon || 'list', 23)
    + '</div><span class="card-status">' + status + '</span></div><span class="subject">' + escaped(quiz.subject || 'QUIZ CỦA EM') + '</span>'
    + '<h3>' + (details?.pinned ? '<span class="pin-mark" title="Đã ghim">' + icon('pin', 14) + '<span class="visually-hidden">Đã ghim </span></span>' : '') + title + '</h3>'
    + (quiz.description ? '<p>' + escaped(quiz.description) + '</p>' : '<p>Trắc nghiệm kèm giải thích đáp án.</p>')
    + '<div class="card-foot"><div class="card-meta"><span>' + icon('list', 15) + quiz.questions.length + ' câu hỏi</span>'
    + (folderLabel || (details?.createdAt ? '<time datetime="' + new Date(details.createdAt).toISOString() + '">'
      + dateFormat.format(details.createdAt) + '</time>' : ''))
    + '</div><div class="card-controls"><button class="icon-button" type="button" data-move-quiz="' + id
    + '" aria-label="Di chuyển hoặc ghim ' + title + '" title="Di chuyển hoặc ghim">' + icon('move', 17)
    + '</button><button class="card-open" type="button" data-quiz="' + id
    + '" aria-label="Làm quiz ' + title + '" aria-keyshortcuts="Delete">' + icon('arrow', 19) + '</button></div></div></article>';
}

const empty = (title, message) => '<div class="empty glass"><div class="subject-icon">' + icon('list', 22)
  + '</div><h3>' + title + '</h3><p>' + message + '</p></div>';

function sortedFolders() {
  return [...folders.values()].sort((first, second) => byName.compare(first.name, second.name));
}

function picker(field, label, choices, value, leadingIcon = '') {
  const selected = choices.find(([key]) => key === value);
  return '<details class="sort-menu' + (field === 'sortOrder' ? '' : ' field-menu') + '">'
    + '<summary aria-label="' + escaped(label) + '" aria-haspopup="menu">'
    + (leadingIcon ? icon(leadingIcon, 17) : '') + '<span data-picker-label>' + escaped(selected?.[1]) + '</span>' + icon('chevron', 15) + '</summary>'
    + '<input type="hidden" name="' + field + '" value="' + escaped(value) + '">'
    + '<div class="sort-options" role="menu" aria-label="' + escaped(label) + '">'
    + choices.map(([key, name]) => '<button type="button" role="menuitemradio" aria-checked="' + (key === value)
      + '" data-picker-option="' + escaped(key) + '"><span class="picker-option-label">' + escaped(name)
      + '</span><span class="picker-check">' + icon('check', 16) + '</span></button>').join('')
    + '</div></details>';
}

function setPickerValue(menu, value) {
  menu.querySelector('input[type="hidden"]').value = value;
  for (const option of menu.querySelectorAll('[data-picker-option]')) {
    const selected = option.dataset.pickerOption === value;
    option.setAttribute('aria-checked', String(selected));
    if (selected) menu.querySelector('[data-picker-label]').textContent = option.querySelector('.picker-option-label').textContent;
  }
}

function renderFolderStrip(items, recentItems) {
  const strip = document.querySelector('#folder-strip');
  const scroll = strip.scrollLeft;
  strip.hidden = false;
  const counts = new Map();
  for (const quiz of items) {
    const id = quizFolder(quiz.id);
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  const locations = [
    { id: '', name: 'Gần đây', tab: 'recent', count: recentItems.length, icon: 'clock' },
    ...sortedFolders()
  ];
  strip.innerHTML = locations.map(folder => {
    const selected = activeFolder === folder.id;
    const id = escaped(folder.id);
    const name = escaped(folder.name);
    const action = folder.tab ? ' data-library-tab="' + folder.tab + '"' : ' data-open-folder="' + id + '" data-folder-target="' + id + '"';
    return '<button type="button" class="folder-tile' + (selected ? ' selected' : '') + '"' + action
      + ' aria-pressed="' + selected + '" title="' + name + '"><span class="folder-icon">' + icon(folder.icon || 'folder', 21)
      + '</span><span class="folder-tile-text"><strong>' + name + '</strong><span>'
      + (folder.count ?? counts.get(folder.id) ?? 0) + ' quiz</span></span></button>';
  }).join('');
  strip.scrollLeft = scroll;
}

function updateCards() {
  cancelQuizDrag();
  const recentOnly = !activeFolder;
  const savedQuizzes = [...saved.values()];
  if (sortOrder !== 'oldest') savedQuizzes.reverse();
  const quizzes = savedQuizzes.concat(samples.filter(quiz => !hiddenSamples.has(quiz.id)));
  const searchKey = textKey(search.trim());
  const sortMenu = document.querySelector('.library-toolbar .sort-menu');
  if (sortMenu) setPickerValue(sortMenu, sortOrder);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  clearTimeout(dayTimer);
  if (recentOnly) {
    dayTimer = setTimeout(() => {
      if (page === 'home' && !activeFolder) updateCards();
    }, Math.max(50, end - now.getTime() + 50));
  }
  const today = time => time >= start && time < end ? time : 0;
  const recentItems = quizzes.filter(quiz => {
    const details = quizDetails.get(quiz.id);
    const inLibrary = saved.has(quiz.id) || quizDetails.has(quiz.id);
    return (inLibrary && !quizFolder(quiz.id)) || today(details?.lastOpenedAt) || today(details?.lastPlayedAt);
  });
  renderFolderStrip(quizzes, recentItems);
  const matches = (recentOnly ? recentItems : quizzes).filter(quiz => {
    const folderId = quizFolder(quiz.id);
    return (!activeFolder || folderId === activeFolder)
      && textKey([quiz.title, quiz.subject, folders.get(folderId)?.name].join(' ')).includes(searchKey);
  });
  matches.sort((first, second) => {
    const a = quizDetails.get(first.id) || {};
    const b = quizDetails.get(second.id) || {};
    if (recentOnly) {
      return Number(progress[first.id]?.best === first.questions.length) - Number(progress[second.id]?.best === second.questions.length)
        || today(b.lastPlayedAt) - today(a.lastPlayedAt)
        || today(b.lastOpenedAt) - today(a.lastOpenedAt)
        || Number(!!b.pinned) - Number(!!a.pinned)
        || (b.createdAt || 0) - (a.createdAt || 0);
    }
    const pinned = Number(!!b.pinned) - Number(!!a.pinned);
    if (pinned) return pinned;
    if (sortOrder === 'name') return byName.compare(first.title, second.title);
    if (sortOrder === 'recent') return (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0);
    const samplesLast = Number(sampleIds.has(first.id)) - Number(sampleIds.has(second.id));
    if (samplesLast) return samplesLast;
    if (sortOrder === 'oldest') return (a.createdAt || 0) - (b.createdAt || 0);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  document.querySelector('#cards').innerHTML = matches.length ? matches.map(card).join('')
    : searchKey ? empty('Không tìm thấy quiz', 'Thử từ khóa khác.')
      : activeFolder ? empty('Thư mục trống', 'Kéo quiz vào thư mục để phân loại.')
        : empty('Chưa có quiz ở Gần đây', 'Mở một thư mục hoặc tạo quiz mới.');
}

function renderLibrary() {
  const folder = folders.get(activeFolder);
  if (!folder) activeFolder = '';
  main.innerHTML = (!folder ? '<section class="hero glass"><div class="hero-copy">'
    + '<h1>Quiz Mờ<span aria-hidden="true">.</span></h1>'
    + '<div class="hero-buttons"><button class="button primary" data-create>' + icon('plus', 18)
    + ' Tạo quiz</button><button class="button secondary" data-page="connect">'
    + icon('link', 17) + ' Kết nối ChatGPT</button></div></div>'
    + '<div class="hero-art" aria-hidden="true">'
    + '<div class="paper paper-back"></div><div class="paper paper-front"><div class="paper-mark">' + icon('list', 26)
    + '</div><div class="paper-line long"></div><div class="paper-line short"></div><div class="paper-option"><i></i><b></b></div>'
    + '<div class="paper-option selected"><i></i><b></b></div></div><div class="art-check">' + icon('check', 21) + '</div></div></section>' : '')
    + '<section class="library"><div class="section-heading"><div class="library-title">'
    + (folder ? '<button type="button" class="text-button library-back" data-open-folder="">' + icon('back', 16) + ' Thư viện</button>' : '')
    + '<' + (folder ? 'h1' : 'h2') + ' id="library-heading" tabindex="-1">' + (folder ? escaped(folder.name) : 'Thư viện quiz')
    + '</' + (folder ? 'h1' : 'h2') + '></div><div class="library-actions">'
    + (folder ? '<button type="button" class="icon-button" data-rename-folder aria-label="Đổi tên thư mục" title="Đổi tên thư mục">' + icon('edit', 17) + '</button>'
      + '<button type="button" class="icon-button" data-remove-folder aria-label="Xóa thư mục" title="Xóa thư mục">' + icon('trash', 17) + '</button>'
      : '<button type="button" class="button secondary" data-transfer>' + icon('repeat', 17) + ' Đồng bộ</button>'
      + '<button type="button" class="button secondary" data-create-folder>' + icon('plus', 17) + ' Tạo thư mục</button>')
    + '</div></div>'
    + '<div id="folder-strip" class="folder-strip" role="group" aria-label="Các mục thư viện"></div>'
    + '<div class="library-toolbar"><label class="search">' + icon('search', 18)
    + '<input type="search" autocomplete="off" placeholder="' + (folder ? 'Tìm trong thư mục…' : 'Tìm trong Gần đây…')
    + '" aria-label="Tìm quiz" value="' + escaped(search) + '"></label>'
    + (folder ? picker('sortOrder', 'Sắp xếp quiz', Object.entries(sortOptions), sortOrder, 'sort') : '') + '</div>'
    + '<div class="quiz-grid" id="cards"></div></section>';
  updateCards();
}

function renderConnect() {
  const endpoint = location.origin + '/mcp';
  main.innerHTML = '<div class="connection-wrap"><button type="button" class="text-button connection-back" data-page="home">' + icon('back', 18)
    + ' Thư viện</button><section class="connection glass"><div class="subject-icon">' + icon('link', 24) + '</div>'
    + '<h1>Kết nối ChatGPT</h1>'
    + '<ol class="steps"><li><span class="step-number">1</span><div><h2>Thêm máy chủ MCP</h2><p>Trong ChatGPT, vào Plugins, nhấn dấu cộng rồi chọn <strong>Add custom MCP server</strong>.</p></div></li>'
    + '<li><span class="step-number">2</span><div><h2>Nhập địa chỉ kết nối</h2><p>Đặt tên <strong>Quiz Mờ</strong>, nhập địa chỉ bên dưới và chọn <strong>No authentication</strong>. Sau đó tạo và cài plugin.</p>'
    + '<div class="copy-row"><input readonly aria-label="Địa chỉ máy chủ MCP" value="' + escaped(endpoint) + '">'
    + '<button type="button" class="button secondary" data-copy-endpoint>' + icon('copy', 17) + ' Sao chép</button></div></div></li></ol></section></div>';
}

function go(nextPage, { clearHash = true } = {}) {
  clearMeaningGrade();
  cancelAutoAdvance();
  cancelQuizDrag();
  pendingImport += 1;
  page = nextPage;
  if (clearHash && location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (page === 'connect') renderConnect();
  else if (page === 'quiz') renderPlayer();
  else renderLibrary();
  window.scrollTo({ top: 0 });
  main.focus({ preventScroll: true });
}

function shuffledOrder(count, previous) {
  const order = Array.from({ length: count }, (_, index) => index);
  const lastOrder = validOrder(previous, count) ? previous : [...order];
  for (let index = count - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  if (count > 1 && order.every((value, index) => value === lastOrder[index])) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
}

function begin(quiz, { restore = true, review = null } = {}) {
  const stored = !review ? progress[quiz.id]?.attempt : null;
  const previous = restore && !stored?.done ? stored : null;
  const count = quiz.questions.length;
  const canonicalOrder = Array.from({ length: count }, (_, index) => index);
  const savedAnswers = quiz.questions.map((question, index) => readQuizAnswer(question, previous?.answers?.[index]));
  const savedDrafts = quiz.questions.map((question, index) => readQuizAnswer(question, previous?.drafts?.[index]));
  const savedFirstWrong = quiz.questions.map((question, index) => question.type === 'short_answer' && savedAnswers[index] === null
    ? readQuizAnswer(question, previous?.firstWrongAnswers?.[index]) : null);
  const inProgress = savedAnswers.some(answer => answer !== null) || savedDrafts.some(draft => draft !== null)
    || savedFirstWrong.some(answer => answer !== null);
  const order = inProgress ? (validOrder(stored?.order, count) ? [...stored.order] : canonicalOrder) : shuffledOrder(count, stored?.order);
  const optionOrders = quiz.questions.map((question, index) => {
    const optionCount = question.options?.length || 0;
    const savedOrder = stored?.optionOrders?.[index];
    if (inProgress && validOrder(savedOrder, optionCount)) return [...savedOrder];
    // Older rounds used the original option order. Keep it for already attempted questions.
    if (inProgress && (savedAnswers[index] !== null || savedDrafts[index] !== null)) {
      return Array.from({ length: optionCount }, (_, number) => number);
    }
    return shuffledOrder(optionCount, savedOrder);
  });
  const questions = order.map(index => quiz.questions[index]);
  const answers = order.map(index => savedAnswers[index]);
  const drafts = order.map(index => savedDrafts[index]);
  const firstWrongAnswers = order.map(index => savedFirstWrong[index]);
  const cursor = order.indexOf(previous?.index);
  const firstBlank = answers.indexOf(null);
  const index = !inProgress ? 0 : cursor >= 0 ? cursor : firstBlank >= 0 ? firstBlank : count - 1;
  attempt = { quiz: { ...quiz, questions }, sourceQuiz: quiz, order, optionOrders, index, answers, drafts, firstWrongAnswers,
    done: false, review, reviewed: false, translations: new Map() };
  if (!review && getQuiz(quiz.id)) {
    updateQuizDetails(quiz.id, { lastOpenedAt: Date.now() });
    updateAttempt();
  }
  go('quiz', { clearHash: false });
}

function updateAttempt(played = false) {
  const { quiz, order, optionOrders, answers, drafts, firstWrongAnswers, index, done, review } = attempt;
  if (review || !getQuiz(quiz.id)) return;
  const points = answers.filter((answer, index) => isCorrectAnswer(quiz.questions[index], answer)).length;
  const previousBest = progress[quiz.id]?.best;
  const savedAnswers = Array(order.length);
  const savedDrafts = Array(order.length);
  const savedFirstWrong = Array(order.length);
  order.forEach((originalIndex, displayIndex) => {
    savedAnswers[originalIndex] = answers[displayIndex];
    savedDrafts[originalIndex] = drafts[displayIndex];
    savedFirstWrong[originalIndex] = firstWrongAnswers[displayIndex];
  });
  progress[quiz.id] = {
    attempt: { answers: savedAnswers, drafts: savedDrafts, firstWrongAnswers: savedFirstWrong, index: order[index], done, order, optionOrders },
    best: answers.includes(null) ? previousBest : Math.max(previousBest || 0, points)
  };
  if (played) updateQuizDetails(quiz.id, { lastPlayedAt: Date.now() });
  storeLibrary();
}

function goToQuestion(index) {
  if (!Number.isInteger(index) || index < 0 || index >= attempt.quiz.questions.length) return;
  cancelAutoAdvance();
  if (index !== attempt.index || attempt.done) {
    clearMeaningGrade();
    attempt.translations.clear();
  }
  attempt.index = index;
  attempt.done = false;
  updateAttempt();
  renderPlayer();
  document.querySelector('#question-title')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function cancelAutoAdvance() {
  clearTimeout(autoAdvanceTimer);
  autoAdvanceTimer = null;
}

function scheduleAutoAdvance() {
  cancelAutoAdvance();
  const session = attempt;
  const { index } = session;
  autoAdvanceTimer = setTimeout(() => {
    autoAdvanceTimer = null;
    if (page !== 'quiz' || attempt !== session || session.index !== index || session.done) return;
    const next = session.answers.findIndex((answer, number) => number > index && answer === null);
    const remaining = next >= 0 ? next : session.answers.indexOf(null);
    if (remaining >= 0) goToQuestion(remaining);
    else finishAttempt();
  }, 1000);
}

function finishAttempt() {
  if (attempt.done || attempt.answers.includes(null)) return;
  cancelAutoAdvance();
  const finishedReview = Boolean(attempt.review);
  if (attempt.review) {
    const { parent, positions } = attempt.review;
    // Review answers are in shuffled subset order. Map them back to the full round.
    attempt.order.forEach((originalIndex, displayIndex) => {
      const parentIndex = positions[originalIndex];
      parent.answers[parentIndex] = attempt.answers[displayIndex];
      parent.drafts[parentIndex] = attempt.drafts[displayIndex];
    });
    attempt = parent;
    attempt.reviewed = true;
  }
  attempt.done = true;
  attempt.translations.clear();
  updateAttempt(finishedReview);
  renderPlayer();
  main.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function canSubmitShort(question, value, firstWrong) {
  return readQuizAnswer(question, value) !== null && (firstWrong === null || !sameText(value, firstWrong));
}

function clearMeaningGrade() {
  meaningGrade?.controller?.abort();
  meaningGrade = null;
}

function submitAnswer(useReferenceOnly = false) {
  const { quiz, index, answers, drafts, firstWrongAnswers } = attempt;
  const question = quiz.questions[index];
  const value = readQuizAnswer(question, drafts[index]);
  if (value === null || answers[index] !== null || meaningGrade?.status === 'loading') return;
  if (question.type === 'short_answer' && !canSubmitShort(question, value, firstWrongAnswers[index])) return;

  const correct = isCorrectAnswer(question, value);
  const term = vietnameseVocabularyTerm(question);
  if (!correct && term && !useReferenceOnly) {
    void checkMeaning(term, value, question.acceptedAnswers);
    return;
  }
  commitAnswer(value, correct);
}

async function checkMeaning(term, value, reference) {
  const grading = { status: 'loading', controller: new AbortController() };
  meaningGrade = grading;
  renderPlayer(false);
  try {
    const response = await fetch('/api/grade-meaning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: grading.controller.signal,
      body: JSON.stringify({ term, answer: value, reference })
    });
    const result = response.ok ? await response.json() : null;
    if (meaningGrade !== grading) return;
    if (typeof result?.equivalent !== 'boolean') throw new Error('Invalid grading response');
    commitAnswer(value, result.equivalent, result.equivalent);
  } catch {
    if (meaningGrade !== grading) return;
    meaningGrade = { status: 'error' };
    renderPlayer(false);
    main.querySelector('[data-short-answer]')?.focus({ preventScroll: true });
  }
}

function commitAnswer(value, correct, equivalent = false) {
  clearMeaningGrade();
  const { quiz, index, answers, firstWrongAnswers } = attempt;
  if (quiz.questions[index].type === 'short_answer') {
    if (!correct && firstWrongAnswers[index] === null) {
      firstWrongAnswers[index] = value;
      updateAttempt(true);
      renderPlayer(false);
      main.querySelector('[data-short-answer]')?.focus({ preventScroll: true });
      return;
    }
    firstWrongAnswers[index] = null;
  }
  answers[index] = equivalent ? { text: value, equivalent: true } : value;
  updateAttempt(true);
  if (correct) scheduleAutoAdvance();
  renderPlayer(false);
  (main.querySelector('[data-results]') || main.querySelector('[data-question]:last-child:not(:disabled)'))?.focus({ preventScroll: true });
}

function answerKeyLabel(question) {
  return question.type === 'short_answer' ? question.acceptedAnswers.join(' · ') : describeAnswer(question, correctChoices(question));
}

function hasChoice(value, index) {
  return Array.isArray(value) ? value.includes(index) : value === index;
}

function sameText(first, second) {
  const canonical = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  return canonical(first) === canonical(second);
}

function displayPrompt(value) {
  return String(value ?? '').replace(/«([^«»]*)»/g, (_, phrase) => phrase.trim());
}

function questionPrompt(question) {
  const term = vietnameseVocabularyTerm(question);
  return term ? displayPrompt(term) + ' nghĩa là gì trong tiếng Việt?' : displayPrompt(question.prompt);
}

function renderQuestionCode(source) {
  if (!source) return '';
  const tokens = /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<directive>^[\t ]*#[\t ]*\w+)|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(?<keyword>\b(?:alignas|auto|bool|break|case|catch|char|class|const|constexpr|continue|default|delete|do|double|else|enum|explicit|extern|false|final|float|for|friend|if|inline|int|long|namespace|new|noexcept|nullptr|operator|override|private|protected|public|return|short|signed|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\b)|(?<number>\b(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b)/gm;
  let highlighted = '';
  let offset = 0;
  for (const match of source.matchAll(tokens)) {
    const type = Object.keys(match.groups).find(key => match.groups[key] !== undefined);
    highlighted += escaped(source.slice(offset, match.index))
      + '<span class="cpp-' + type + '">' + escaped(match[0]) + '</span>';
    offset = match.index + match[0].length;
  }
  highlighted += escaped(source.slice(offset));
  return '<div class="question-code"><div class="question-code-bar"><span>C++</span>'
    + '<button type="button" class="button secondary question-code-copy" data-copy-code aria-label="Sao chép mã C++">'
    + icon('copy', 15) + ' Sao chép</button></div><pre tabindex="0" aria-label="Đoạn mã C++"><code>' + highlighted + '</code></pre></div>';
}

function translatedText(original, translated) {
  return translated && !sameText(original, translated) ? translated : '';
}

function renderTranslationPrompt(question, state) {
  if (state?.status === 'loading') {
    return '<div class="translation-panel translation-loading" role="status"><span class="translation-caption">' + icon('translate', 15)
      + ' Đang dịch…</span><span class="translation-skeleton" aria-hidden="true"></span><span class="translation-skeleton short" aria-hidden="true"></span></div>';
  }
  if (!state) return '';
  const translated = translatedText(displayPrompt(question.prompt), displayPrompt(state.result?.prompt));
  const hasOptions = question.options?.some((option, index) => translatedText(option, state.result?.options[index]));
  return (translated ? '<div class="translation-panel translation-reveal"><span class="translation-caption">' + icon('translate', 15)
    + ' Tiếng Việt</span><p lang="vi">' + escaped(translated) + '</p></div>' : '')
    + (state.status === 'error' ? '<p class="translation-message" role="status">' + escaped(state.message) + '</p>'
      : !translated && !hasOptions ? '<p class="translation-message" role="status">Nội dung đã là tiếng Việt hoặc được giữ nguyên.</p>' : '');
}

function renderOptionTranslation(option, state, index) {
  if (state?.status === 'loading') return '<span class="translation-skeleton option-skeleton" aria-hidden="true"></span>';
  const translated = translatedText(option, state?.result?.options[index]);
  return translated ? '<span class="translated-option translation-reveal" lang="vi">' + escaped(translated) + '</span>' : '';
}

function renderAnswerInput(question, value, answered, translation, optionOrder, firstWrong) {
  if (question.type === 'short_answer') {
    const retry = !answered && firstWrong !== null;
    const grading = meaningGrade?.status === 'loading';
    const label = retry ? 'Gửi lần cuối' : 'Gửi câu trả lời';
    return '<div class="short-answer-entry"><input type="text" class="short-answer" data-short-answer value="' + escaped(describeAnswer(question, value))
      + '" maxlength="280" aria-label="Câu trả lời" placeholder="Nhập câu trả lời…" autocomplete="off" enterkeyhint="send"'
      + (answered || grading ? ' readonly' : '') + (retry ? ' aria-describedby="short-answer-hint"' : '') + '>'
      + (answered ? '' : '<button type="button" class="button primary short-answer-submit" data-submit-short aria-label="' + label + '" title="' + label + '"'
        + (!grading && canSubmitShort(question, value, firstWrong) ? '' : ' disabled') + '>' + icon('arrow', 19) + '</button>') + '</div>'
      + (grading ? '<p class="translation-message" role="status">Đang đối chiếu nghĩa…</p>' : '')
      + (meaningGrade?.status === 'error' ? '<div class="feedback" role="status"><p>Chưa đối chiếu được nghĩa. Em có thể gửi lại hoặc chấm theo đáp án mẫu.</p>'
        + '<button type="button" class="button secondary" data-grade-reference>Chấm theo mẫu</button></div>' : '')
      + (retry ? '<div class="feedback" id="short-answer-hint" role="status"><strong>Gợi ý · Còn một lần thử</strong><p>'
        + escaped(shortAnswerHint(question)) + '</p></div>' : '');
  }
  const multiple = question.type === 'multiple';
  const correct = answered ? correctChoices(question) : [];
  return '<div class="options" role="group" aria-labelledby="question-title">'
    + optionOrder.map((number, displayIndex) => {
      const option = question.options[number];
      const picked = hasChoice(value, number);
      const answerClass = correct.includes(number) ? ' correct' : answered && picked ? ' incorrect' : '';
      return '<button class="option' + (picked ? ' picked' : '') + answerClass + '" data-option="' + number
        + '" aria-pressed="' + picked + '"' + (answered ? ' disabled' : '') + '><span aria-hidden="true" class="option-letter'
        + (multiple ? ' option-checkbox">' + icon('check', 15) : '">' + String.fromCharCode(65 + displayIndex)) + '</span>'
        + '<span class="option-content"><span class="option-original">' + escaped(option) + '</span>'
        + '<span class="option-translation-slot" data-translation-option="' + number + '">' + renderOptionTranslation(option, translation, number) + '</span></span>'
        + (answerClass ? icon(answerClass === ' correct' ? 'check' : 'x', 19) : '') + '</button>';
    }).join('') + '</div>';
}

function renderQuestionMap(answers, index, answeredCount) {
  return '<aside class="question-map glass" aria-label="Danh sách câu hỏi"><header class="question-map-head"><h2>Câu hỏi</h2>'
    + '<span>' + answeredCount + ' / ' + answers.length + '</span></header><div class="question-map-grid">'
    + answers.map((value, number) => {
      const checked = value !== null;
      const current = index === number;
      return '<button type="button" class="question-number' + (checked ? ' is-answered' : '') + (current ? ' is-current' : '')
        + '" data-question="' + number + '" aria-label="Câu ' + (number + 1) + ', ' + (checked ? 'đã làm' : 'chưa làm') + '"'
        + (current ? ' aria-current="step"' : '') + '>' + String(number + 1).padStart(2, '0') + '</button>';
    }).join('') + '</div><div class="question-map-legend"><span><i class="legend-answered"></i> Đã làm</span><span><i></i> Chưa làm</span></div></aside>';
}

function translationButtonLabel(state) {
  return state?.status === 'loading' ? 'Đang dịch…' : state?.status === 'error' ? 'Thử dịch lại' : state ? 'Ẩn bản dịch' : 'Dịch câu hỏi';
}

function renderPlayer(enterQuestion = true) {
  const { quiz, index, answers, drafts, done, review, reviewed } = attempt;
  const count = quiz.questions.length;
  const answeredCount = answers.reduce((sum, answer) => sum + (answer === null ? 0 : 1), 0);
  const question = quiz.questions[index];
  const chosen = drafts[index];
  const translation = review ? null : attempt.translations.get(question);
  const canTranslate = !done && !review && canTranslateQuestion(question, quiz);
  const controls = '<div class="player-top"><button class="text-button" data-page="home">' + icon('back', 18)
    + ' Thư viện</button><div class="player-tools">'
    + (canTranslate ? '<button type="button" class="button secondary translate-toggle" data-translate aria-pressed="' + Boolean(translation && translation.status !== 'error') + '"'
      + (translation?.status === 'loading' ? ' disabled aria-busy="true"' : '') + '>' + icon('translate', 18)
      + '<span data-translation-label>' + translationButtonLabel(translation) + '</span></button>' : '')
    + '<button class="button secondary" data-share>' + icon('qr', 17) + ' Chia sẻ</button></div></div>';
  if (done) {
    const points = answers.filter((answer, number) => isCorrectAnswer(quiz.questions[number], answer)).length;
    main.innerHTML = '<div class="player player-result">' + controls + '<section class="result glass">'
      + eyebrow(reviewed ? 'KẾT QUẢ SAU KHI ÔN' : 'KẾT QUẢ') + '<h1>' + escaped(quiz.title) + '</h1>'
      + '<div class="score-ring" style="--score-value:' + (points / count * 100) + '%"><div class="score">'
      + points + '<span> / ' + count + '</span></div></div><p>Số câu trả lời đúng</p><div class="result-buttons">'
      + (points < count ? '<button class="button primary" data-review-missed>' + icon('repeat', 17) + ' Ôn câu sai</button>' : '')
      + '<button class="button ' + (points < count ? 'secondary' : 'primary') + '" data-retry>' + icon('repeat', 17)
      + ' Làm lại</button>'
      + (points === count ? '<button class="button secondary" data-remove>' + icon('trash', 17) + ' Xóa quiz</button>' : '')
      + '</div></section><section class="review"><h2>Xem lại đáp án</h2>'
      + quiz.questions.map((question, number) => '<details class="review-item glass"><summary><span class="review-mark">'
        + icon(isCorrectAnswer(question, answers[number]) ? 'check' : 'x', 17) + '</span><span>'
        + (number + 1) + '. ' + escaped(questionPrompt(question)) + '</span></summary><div><p>Câu trả lời của em <strong>'
        + escaped(describeAnswer(question, answers[number])) + '</strong></p><p>Đáp án <strong>'
        + escaped(answerKeyLabel(question)) + '</strong></p>'
        + (question.explanation ? '<p>' + escaped(question.explanation) + '</p>' : '') + '</div></details>').join('') + '</section></div>';
    return;
  }
  const answered = answers[index] !== null;
  const correct = isCorrectAnswer(question, answers[index]);
  const typeLabel = question.type === 'multiple' ? 'Chọn ' + question.answerIndices.length + ' đáp án' : questionFormats[question.type];
  main.innerHTML = '<div class="player">' + controls + '<div class="play-layout"><section class="play-card glass"><header class="play-title"><h1>'
    + (review ? 'Ôn câu sai · ' : '') + escaped(quiz.title) + '</h1><span>Câu ' + (index + 1) + ' / ' + count + '</span></header>'
    + '<progress max="' + count + '" value="' + answeredCount + '" aria-label="Số câu đã trả lời"></progress>'
    + '<div' + (enterQuestion ? ' class="question-enter"' : '') + '>'
    + '<div class="question-statement"><p class="question-type">' + (typeLabel || 'Chọn một đáp án') + '</p>'
    + '<h2 tabindex="-1" id="question-title">' + escaped(questionPrompt(question)) + '</h2>'
    + '<div class="prompt-translation-slot" data-translation-prompt aria-live="polite">' + renderTranslationPrompt(question, translation) + '</div>'
    + renderQuestionCode(question.code) + '</div>'
    + renderAnswerInput(question, answered ? answers[index] : chosen, answered, translation, attempt.optionOrders[attempt.order[index]], attempt.firstWrongAnswers[index]) + '</div>'
    + (answered ? '<div class="feedback' + (correct && autoAdvanceTimer !== null ? ' auto-advance' : '') + '" role="status"><strong>' + (correct ? 'Chính xác!' : 'Đáp án đúng · ' + escaped(answerKeyLabel(question)))
      + '</strong>' + (question.explanation ? '<p>' + escaped(question.explanation) + '</p>' : '') + '</div>' : '')
    + '<div class="play-foot"><div class="question-navigation" role="group" aria-label="Điều hướng câu hỏi">'
    + '<button type="button" class="button secondary" data-question="' + (index - 1) + '"' + (!index ? ' disabled' : '') + '>' + icon('back', 17) + ' Câu trước</button>'
    + '<button type="button" class="button secondary" data-question="' + (index + 1) + '"' + (index === count - 1 ? ' disabled' : '') + '>Câu sau ' + icon('arrow', 17) + '</button></div>'
    + (answeredCount === count ? '<button class="button primary" data-results>Xem kết quả ' + icon('arrow', 18) + '</button>'
      : answered && index === count - 1 ? '<button class="button primary" data-question="' + answers.indexOf(null) + '">Tới câu chưa làm ' + icon('arrow', 18) + '</button>' : '')
    + '</div></section>' + renderQuestionMap(answers, index, answeredCount) + '</div></div>';
}

function refreshTranslation(session, question) {
  if (page !== 'quiz' || attempt !== session || session.done || session.quiz.questions[session.index] !== question) return;
  const state = session.translations.get(question);
  const button = main.querySelector('[data-translate]');
  if (!button) return;
  button.disabled = state?.status === 'loading';
  button.setAttribute('aria-pressed', String(Boolean(state && state.status !== 'error')));
  if (button.disabled) button.setAttribute('aria-busy', 'true');
  else button.removeAttribute('aria-busy');
  button.querySelector('[data-translation-label]').textContent = translationButtonLabel(state);
  main.querySelector('[data-translation-prompt]').innerHTML = renderTranslationPrompt(question, state);
  for (const slot of main.querySelectorAll('[data-translation-option]')) {
    const index = Number(slot.dataset.translationOption);
    slot.innerHTML = renderOptionTranslation(question.options[index], state, index);
  }
}

function translationKey(question) {
  return JSON.stringify([question.prompt, question.options || []]);
}

function canTranslateQuestion(question, quiz) {
  return !vietnameseVocabularyTerm(question)
    && !(question.code && (quiz.sourceLanguage === 'vi' || question.options?.length > 4));
}

function validTranslation(question, result) {
  return typeof result?.prompt === 'string' && result.prompt.trim() && Array.isArray(result.options)
    && result.options.length === (question.options?.length || 0)
    && result.options.every(option => typeof option === 'string' && option.trim());
}

function getCachedTranslation(question) {
  const cached = localTranslations.get(translationKey(question));
  if (validTranslation(question, cached)) return cached;
  const embedded = question.vi;
  const options = question.options || [];
  return validTranslation(question, embedded) && !sameText(question.prompt, embedded.prompt)
    && options.every((option, index) => translatedText(option, embedded.options[index])) ? embedded : null;
}

function saveTranslationCache() {
  // Bound local storage so that translations do not crowd out saved quiz progress.
  let serialized = JSON.stringify([...localTranslations]);
  while (serialized.length > 350000 && localTranslations.size > 0) {
    localTranslations.delete(localTranslations.keys().next().value);
    serialized = JSON.stringify([...localTranslations]);
  }
  try {
    localStorage.setItem(translationCacheKey, serialized);
  } catch {}
}

function transferQuestions() {
  return [...saved.values(), ...samples.filter(quiz => quizDetails.has(quiz.id) || progress[quiz.id])]
    .flatMap(quiz => quiz.questions);
}

function createLibraryBackup() {
  const keys = new Set(transferQuestions().map(translationKey));
  return {
    format: 'quiz-mo-library', version: 1, createdAt: Date.now(), library: libraryData(),
    translations: [...localTranslations].filter(([key]) => keys.has(key))
  };
}

function showTransferStatus(message) {
  transferStatus.textContent = message;
  transferStatus.hidden = !message;
}

let transferGeneration = 0;
let transferTimer = null;
let transferStream = null;
let legacyTransferLink = '';
let transferSharedQuiz = null;

function stopTransfer() {
  transferGeneration += 1;
  clearInterval(transferTimer);
  transferTimer = null;
  transferVideo.pause();
  transferVideo.srcObject = null;
  transferStream?.getTracks().forEach(track => track.stop());
  transferStream = null;
}

function showTransferMode(mode) {
  document.querySelector('#transfer-send').hidden = mode !== 'send';
  document.querySelector('#transfer-receive').hidden = mode !== 'receive';
  document.querySelector('#transfer-legacy').hidden = mode !== 'legacy';
  transferDialog.querySelector('[data-show-qr]').setAttribute('aria-pressed', String(mode === 'send'));
  transferDialog.querySelector('[data-scan-qr]').setAttribute('aria-pressed', String(mode === 'receive'));
}

function openTransfer({ link = '', quiz = null } = {}) {
  stopTransfer();
  legacyTransferLink = link;
  transferSharedQuiz = quiz;
  document.querySelector('#transfer-title').textContent = quiz ? 'Chia sẻ quiz' : 'Đồng bộ thư viện';
  document.querySelector('#transfer-summary').textContent = quiz ? quiz.title + ' · ' + quiz.questions.length + ' câu'
    : saved.size + ' quiz · ' + folders.size + ' thư mục';
  transferDialog.querySelector('.transfer-actions').hidden = Boolean(quiz);
  document.querySelector('#transfer-send .transfer-hint').textContent = quiz
    ? 'Mở Đồng bộ → Quét QR trong Quiz Mờ trên thiết bị nhận.'
    : 'Trên thiết bị nhận, mở Đồng bộ và chọn Quét QR. Giữ mã QR trên màn hình đến khi nhận xong.';
  showTransferMode(link ? 'legacy' : '');
  showTransferStatus('');
  if (!transferDialog.open) transferDialog.showModal();
  if (quiz) showLibraryQr();
}

function drawTransferQr(value) {
  const { modules } = createQr(value, { errorCorrectionLevel: value.length > 1060 ? 'L' : 'M' });
  const quietZone = 4;
  const scale = Math.max(4, Math.floor(720 / (modules.size + quietZone * 2)));
  transferCanvas.width = transferCanvas.height = (modules.size + quietZone * 2) * scale;
  const context = transferCanvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, transferCanvas.width, transferCanvas.height);
  context.fillStyle = '#000';
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) context.fillRect((column + quietZone) * scale, (row + quietZone) * scale, scale, scale);
    }
  }
}

async function createSharedQuizBackup(quiz) {
  const normalized = normalizeQuiz(quiz);
  const id = await quizId(normalized);
  return {
    format: 'quiz-mo-library', version: 1, mode: 'quiz',
    library: { quizzes: [{ ...normalized, id }], folders: [], quizDetails: [], progress: {}, hiddenSamples: [], sortOrder: 'newest' }
  };
}

async function createTransferFrames(backup) {
  const token = await encodeLibraryTransfer(backup);
  if (token.length <= SINGLE_QR_LIMIT) return createFramesFromToken(token);
  try {
    const cloud = await createCloudQr(token);
    if (cloud) return [cloud];
  } catch {
    // Offline, exhausted free quota, or unavailable service: optical transfer still works.
  }
  return createFramesFromToken(token);
}

async function createShareFrames(quiz) {
  try {
    const link = new URL('/', location.origin);
    link.hash = 'q=' + await encodeQuiz(quiz);
    if (link.href.length <= SINGLE_QR_LIMIT) return [link.href];
  } catch {
    // Very long quiz links use the same framed transfer as libraries.
  }
  return createTransferFrames(await createSharedQuizBackup(quiz));
}

async function showLibraryQr() {
  stopTransfer();
  const generation = transferGeneration;
  showTransferMode('send');
  transferCanvas.width = transferCanvas.height = 0;
  document.querySelector('#transfer-frame-count').textContent = '';
  showTransferStatus('Đang tạo mã QR…');
  try {
    const frames = transferSharedQuiz ? await createShareFrames(transferSharedQuiz) : await createTransferFrames(createLibraryBackup());
    if (generation !== transferGeneration || !transferDialog.open) return;
    let index = 0;
    const counter = document.querySelector('#transfer-frame-count');
    const renderFrame = () => {
      drawTransferQr(frames[index]);
      counter.textContent = parseCloudQr(frames[index]) ? 'Mã QR có hiệu lực 30 phút' : frames.length === 1 ? 'Mã QR đã sẵn sàng' : 'Mã ' + (index + 1) + ' / ' + frames.length;
      index = (index + 1) % frames.length;
    };
    renderFrame();
    showTransferStatus('');
    if (frames.length > 1) {
      document.querySelector('#transfer-send .transfer-hint').textContent = 'Chế độ ngoại tuyến hoặc đã hết hạn mức miễn phí. Giữ camera trước mã QR chuyển động cho đến khi nhận xong.';
      transferTimer = setInterval(renderFrame, 600);
    } else {
      document.querySelector('#transfer-send .transfer-hint').textContent = 'Mở Đồng bộ → Quét QR trong Quiz Mờ trên thiết bị nhận.';
    }
  } catch (error) {
    if (generation === transferGeneration) showTransferStatus(error.message || 'Không tạo được mã QR.');
  }
}

function stopScanCamera() {
  clearInterval(transferTimer);
  transferTimer = null;
  transferStream?.getTracks().forEach(track => track.stop());
  transferVideo.srcObject = null;
  transferStream = null;
}

function quizTokenFromQr(value) {
  try {
    const url = new URL(value);
    if (url.origin === location.origin && url.pathname === '/' && url.hash.startsWith('#q=')) return url.hash.slice(3);
  } catch {}
  return null;
}

// A shared quiz is a fresh local copy, never the sender's saved attempt.
async function importSharedQuiz(input, active = () => true) {
  const quiz = normalizeQuiz(input);
  const baseId = await quizId(quiz);
  if (!active()) return;
  // If this content already exists, give the new copy its own progress key.
  // This preserves the original quiz, its folder and its scores.
  let id = baseId;
  while (saved.has(id) || Object.hasOwn(progress, id) || sampleIds.has(id)) {
    id = baseId + '~' + crypto.randomUUID().replaceAll('-', '');
  }
  if (!saveImportedQuiz(quiz, id)) throw new Error('Bộ nhớ thiết bị không đủ để lưu quiz.');
  transferDialog.close();
  showImportedQuiz(id);
}

async function receiveTransfer(backup, active) {
  if (backup.mode === 'quiz') {
    if (backup.library.quizzes.length !== 1) throw new Error('Mã chia sẻ quiz không hợp lệ.');
    await importSharedQuiz(backup.library.quizzes[0], active);
  } else {
    await importLibrary(backup, active);
  }
}

async function scanLibraryQr() {
  stopTransfer();
  const generation = transferGeneration;
  const active = () => generation === transferGeneration && transferDialog.open;
  showTransferMode('receive');
  transferProgress.max = 1;
  transferProgress.value = 0;
  transferScanCount.textContent = 'Đưa mã QR vào khung';
  showTransferStatus('Đang mở camera…');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Thiết bị này chưa hỗ trợ quét bằng camera.');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    if (!active()) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    transferStream = stream;
    transferVideo.srcObject = stream;
    await transferVideo.play();
    if (!active()) return;
    showTransferStatus('');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let received = null;
    transferTimer = setInterval(async () => {
      if (!active() || transferVideo.readyState < 2 || !transferVideo.videoWidth) return;
      try {
        const ratio = Math.min(1, 1024 / Math.max(transferVideo.videoWidth, transferVideo.videoHeight));
        const width = Math.round(transferVideo.videoWidth * ratio);
        const height = Math.round(transferVideo.videoHeight * ratio);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        context.drawImage(transferVideo, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height);
        const qr = readQr(pixels.data, width, height, { inversionAttempts: 'dontInvert' });
        if (!qr) return;
        const quizToken = quizTokenFromQr(qr.data);
        if (quizToken) {
          stopScanCamera();
          showTransferStatus('Đang lưu quiz…');
          await importSharedQuiz(await decodeQuiz(quizToken), active);
          return;
        }
        if (parseCloudQr(qr.data)) {
          stopScanCamera();
          transferProgress.value = 1;
          transferScanCount.textContent = 'Đã nhận mã QR';
          showTransferStatus('Đang tải và giải mã dữ liệu…');
          const backup = await decodeLibraryTransfer(await readCloudQr(qr.data));
          if (active()) await receiveTransfer(backup, active);
          return;
        }
        const frame = parseLibraryFrame(qr.data);
        if (!frame) return;
        if (!received) received = { id: frame.id, count: frame.count, chunks: new Map() };
        if (received.id !== frame.id || received.count !== frame.count || received.chunks.has(frame.index)) return;
        received.chunks.set(frame.index, frame.chunk);
        transferProgress.max = received.count;
        transferProgress.value = received.chunks.size;
        transferScanCount.textContent = 'Đã quét ' + received.chunks.size + ' / ' + received.count;
        if (received.chunks.size !== received.count) return;
        stopScanCamera();
        showTransferStatus('Đang nhận dữ liệu…');
        const backup = await assembleLibraryFrames(received.id, received.count, received.chunks);
        if (active()) await receiveTransfer(backup, active);
      } catch (error) {
        if (!active()) return;
        stopTransfer();
        showTransferStatus(error.message || 'Quét mã QR chưa thành công. Em hãy thử lại.');
      }
    }, 110);
  } catch (error) {
    if (!active()) return;
    stopTransfer();
    const messages = {
      NotAllowedError: 'Camera chưa được cấp quyền. Em hãy cho phép Quiz Mờ sử dụng camera rồi quét lại.',
      NotFoundError: 'Thiết bị này không có camera.',
      NotReadableError: 'Camera đang được sử dụng. Em hãy đóng ứng dụng camera rồi quét lại.'
    };
    showTransferStatus(messages[error.name] || error.message || 'Chưa mở được camera.');
  }
}

transferDialog.addEventListener('close', stopTransfer);
window.addEventListener('pagehide', stopTransfer);

async function importLibrary(backup, active = () => true, dialog = transferDialog) {
  const before = localStorage.getItem(storageKey);
  const merged = await mergeLibraryBackup(libraryData(), backup, samples, { allowRevisions: dialog === importDialog });
  if (!active()) return;
  if (localStorage.getItem(storageKey) !== before) {
    throw new Error('Thư viện vừa thay đổi. Em hãy nhập lại.');
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(merged.library));
  } catch {
    throw new Error('Bộ nhớ thiết bị không đủ để nhập thư viện.');
  }
  loadStorage();
  const eligible = new Map(transferQuestions().map(question => [translationKey(question), question]));
  if (Array.isArray(backup.translations)) {
    for (const entry of backup.translations) {
      if (!Array.isArray(entry) || entry.length !== 2) continue;
      const [key, translation] = entry;
      const question = eligible.get(key);
      if (question && validTranslation(question, translation)) localTranslations.set(key, translation);
    }
    saveTranslationCache();
  }
  dialog.close();
  if (page === 'home') renderLibrary();
  else go('home');
  notify('Đã nhập ' + merged.quizCount + ' quiz');
}

async function importExistingLibrary() {
  if (!legacyTransferLink) return;
  stopTransfer();
  const generation = transferGeneration;
  const active = () => generation === transferGeneration && transferDialog.open;
  showTransferStatus('Đang đồng bộ thư viện…');
  try {
    const backup = await decodeLibraryTransfer(legacyTransferLink);
    if (active()) await importLibrary(backup, active);
  } catch (error) {
    if (active()) showTransferStatus(error.message);
  }
}

function requestTranslations(questions) {
  const keys = questions.map(translationKey);
  const inputs = questions.map(question => ({ prompt: question.prompt, options: question.options || [] }));
  const batch = inputs.length > 1;
  const payload = batch ? { sourceLanguage: 'auto', questions: inputs } : { sourceLanguage: 'auto', ...inputs[0] };
  const promise = (async () => {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Chưa lấy được bản dịch từ Gemini.');
    const results = batch ? data.translations : [data];
    if (!Array.isArray(results) || results.length !== questions.length
        || results.some((result, index) => !validTranslation(questions[index], result))) {
      throw new Error('Bản dịch chưa đầy đủ. Em thử lại nhé.');
    }
    results.forEach((result, index) => {
      localTranslations.delete(keys[index]);
      localTranslations.set(keys[index], result);
    });
    saveTranslationCache();
    return results;
  })().finally(() => {
    for (const key of keys) {
      if (pendingTranslations.get(key)?.promise === promise) pendingTranslations.delete(key);
    }
  });
  keys.forEach((key, index) => pendingTranslations.set(key, { promise, index }));
  return promise;
}

async function loadTranslation(question) {
  const cached = getCachedTranslation(question);
  if (cached) return cached;
  const pending = pendingTranslations.get(translationKey(question));
  if (pending) return (await pending.promise)[pending.index];
  return (await requestTranslations([question]))[0];
}

function prefetchQuizTranslations(session) {
  const fullQuiz = session.sourceQuiz;
  if (prefetchJobs.has(fullQuiz.id)) return;
  const questions = [...session.quiz.questions.slice(session.index + 1),
    ...session.quiz.questions.slice(0, session.index + 1), ...fullQuiz.questions];
  const unique = [...new Map(questions.map(question => [translationKey(question), question])).values()];
  const job = (async () => {
    // Finish one small batch at a time, prioritizing the next questions.
    for (;;) {
      const batch = unique.filter(question => canTranslateQuestion(question, fullQuiz) && !getCachedTranslation(question)
        && !pendingTranslations.has(translationKey(question))).slice(0, translationBatchSize);
      if (!batch.length) return;
      await requestTranslations(batch);
    }
  })().catch(() => {
    // A foreground click can retry a failed batch without exposing background errors.
  }).finally(() => prefetchJobs.delete(fullQuiz.id));
  prefetchJobs.set(fullQuiz.id, job);
}

async function toggleTranslation() {
  const session = attempt;
  if (session.review || session.done) return;
  const question = session.quiz.questions[session.index];
  const state = session.translations.get(question);
  if (state?.status === 'loading') return;
  if (state?.status === 'ready') {
    session.translations.delete(question);
    refreshTranslation(session, question);
    return;
  }
  const cached = getCachedTranslation(question);
  if (cached) {
    session.translations.set(question, { status: 'ready', result: cached });
    refreshTranslation(session, question);
    prefetchQuizTranslations(session);
    return;
  }
  const loading = { status: 'loading' };
  session.translations.set(question, loading);
  refreshTranslation(session, question);
  const requested = loadTranslation(question);
  prefetchQuizTranslations(session);
  try {
    const result = await requested;
    if (session.translations.get(question) !== loading) return;
    session.translations.set(question, { status: 'ready', result });
  } catch (error) {
    if (session.translations.get(question) !== loading) return;
    session.translations.set(question, {
      status: 'error', result: question.vi,
      message: error instanceof TypeError ? 'Chưa kết nối được Gemini. Bấm thử dịch lại.' : error.message
    });
  }
  refreshTranslation(session, question);
}

function saveQuiz(quiz, id, folderId = '') {
  const previous = saved.get(id);
  if (!previous) updateQuizDetails(id, { createdAt: Date.now(), folderId });
  else {
    try {
      quiz = normalizeQuiz({ ...quiz, sourceLanguage: quiz.sourceLanguage || previous.sourceLanguage,
        questions: quiz.questions.map((question, index) => ({
          ...question, hint: question.hint || previous.questions[index]?.hint,
          vocabularyTerm: question.vocabularyTerm || previous.questions[index]?.vocabularyTerm, vi: question.vi || previous.questions[index]?.vi
        })) });
    } catch {
      // The incoming quiz already passed validation. Preserve it if the union is too large.
    }
  }
  saved.set(id, { ...quiz, id });
  return storeLibrary();
}

function saveImportedQuiz(quiz, id) {
  const previous = saved.get(id);
  const previousDetails = quizDetails.get(id);
  if (saveQuiz(quiz, id)) return true;
  // Storage failure must not leave a phantom quiz in the library.
  if (previous) saved.set(id, previous);
  else saved.delete(id);
  if (previousDetails) quizDetails.set(id, previousDetails);
  else quizDetails.delete(id);
  return false;
}

function showImportedQuiz(id, alreadySaved = false) {
  activeFolder = quizFolder(id);
  search = '';
  go('home'); // Consume the link and show the library without starting an attempt.
  notify(alreadySaved ? 'Quiz đã có trong thư viện' : 'Đã thêm quiz vào thư viện');
}

async function importLink() {
  const hash = location.hash;
  if (!hash.startsWith('#q=')) return;
  const currentImport = ++pendingImport;
  try {
    const quiz = await decodeQuiz(hash.slice(3));
    const id = await quizId(quiz);
    if (currentImport !== pendingImport || location.hash !== hash) return;
    const alreadySaved = saved.has(id);
    if (!saveImportedQuiz(quiz, id)) {
      go('home');
      notify('Bộ nhớ thiết bị không đủ để lưu quiz.');
      return;
    }
    // Reopening a previously imported MCP link must not delete local progress.
    showImportedQuiz(id, alreadySaved);
  } catch {
    if (currentImport !== pendingImport || location.hash !== hash) return;
    go('home');
    notify('Link quiz không hợp lệ hoặc chưa được sao chép đầy đủ.');
  }
}

function quizPrompt(format) {
  const formats = {
    single: '{"type":"single","options":["A","B","C","D"],"answerIndex":0} — một đáp án đúng, chỉ số tính từ 0. Thay đổi vị trí đáp án giữa các câu.',
    multiple: '{"type":"multiple","options":["A","B","C","D"],"answerIndices":[0,2]} — từ hai đáp án đúng trở lên, chỉ số tính từ 0.',
    true_false: '{"type":"true_false","options":["Vrai","Faux"],"answer":true} — nhãn đúng trước, nhãn sai sau. Đáp án là true hoặc false.',
    short_answer: '{"type":"short_answer","acceptedAnswers":["réponse"],"hint":"Gợi ý ngắn về loại từ"} — câu trả lời ngắn. Viết gợi ý nhẹ, tránh lộ đáp án. Thêm các cách viết đúng tương đương nếu phù hợp.'
  };
  const selected = format === 'mixed' ? Object.values(formats) : [formats[format]];
  return [
    'Dựa vào tài liệu em gửi, soạn từ 1 đến 30 câu. Chỉ xuất JSON hợp lệ với khung {"title":"Tên quiz","subject":"Môn học","sourceLanguage":"fr","questions":[...]}.',
    'Đổi sourceLanguage theo ngôn ngữ đề (fr, en, vi…). Mỗi câu có prompt bằng ngôn ngữ đề, explanation ngắn bằng tiếng Việt và các trường theo dạng bên dưới. Các lựa chọn và đáp án điền theo ngôn ngữ yêu cầu. Khi hỏi nghĩa từ tiếng Pháp, viết lời hỏi tiếng Việt, ghi từ tiếng Pháp vào vocabularyTerm và liệt kê các nghĩa tiếng Việt tương đương trong acceptedAnswers.',
    'Với câu có mã C++, để câu hỏi trong prompt và đặt mã nguyên văn trong trường code, giữ nguyên xuống dòng và thụt lề.',
    ...(format === 'mixed' ? ['Kết hợp các dạng sau tùy nội dung, trong cùng một quiz.'] : []),
    ...selected,
    'Với đề ngoại ngữ, thêm vi.prompt là bản dịch câu hỏi và vi.options là bản dịch toàn bộ lựa chọn theo đúng thứ tự nếu có. Với câu điền đáp án, vi chỉ có prompt. Với đề tiếng Việt, bỏ vi.'
  ].join('\n');
}

function openImport() {
  importForm.reset();
  importError.hidden = true;
  copyPromptLabel.textContent = 'Sao chép câu lệnh';
  document.querySelector('#question-format-menu').innerHTML = picker(
    'questionFormat', 'Định dạng câu lệnh', [['mixed', 'Kết hợp nhiều dạng'], ...Object.entries(questionFormats)], 'mixed'
  );
  importDialog.showModal();
}

async function saveAndOpen(quiz, dialog) {
  const id = await quizId(quiz);
  const stored = saveQuiz(quiz, id, page === 'home' ? activeFolder : '');
  dialog.close();
  if (stored) notify('Đã lưu quiz');
  if (location.hash) history.replaceState(null, '', location.pathname);
  begin(saved.get(id));
}

function importQuizFiles(quizzes, active) {
  return importLibrary({ format: 'quiz-mo-library', version: 1,
    library: { quizzes, folders: [], quizDetails: [], hiddenSamples: [], progress: {} } }, active, importDialog);
}

jsonFileInput.addEventListener('change', async () => {
  const files = jsonFileInput.files;
  if (!files.length) return;
  const active = () => importDialog.open && jsonFileInput.files === files;
  importError.hidden = true;
  try {
    if ([...files].reduce((size, file) => size + file.size, 0) > MAX_BACKUP_BYTES) {
      throw new Error('Tổng dung lượng tệp quá lớn. Hãy chia thành nhiều lượt nhập.');
    }
    if (files.length === 1) {
      const content = await files[0].text();
      if (!active()) return;
      let data;
      try { data = JSON.parse(content); } catch {}
      if (data?.format === 'quiz-mo-library') {
        await importLibrary(parseLibraryBackup(content), active, importDialog);
      } else {
        if (files[0].size > maxImportSize) throw new Error('Tệp JSON quá lớn. Hãy chia thành nhiều quiz nhỏ hơn.');
        importPayload.value = content;
        importPayload.focus();
      }
    } else {
      const quizzes = await Promise.all([...files].map(async file => {
        try {
          if (file.size > maxImportSize) throw new Error('Tệp quá lớn.');
          const data = JSON.parse(await file.text());
          const quiz = normalizeQuiz(data);
          return { ...quiz, id: await quizId(quiz), replacesQuizId: data.replacesQuizId };
        } catch (error) {
          throw new Error(file.name + ' · ' + (error instanceof SyntaxError ? 'JSON không hợp lệ.' : error.message));
        }
      }));
      if (active()) await importQuizFiles(quizzes, active);
    }
  } catch (error) {
    if (!active()) return;
    importError.textContent = error.message;
    importError.hidden = false;
    jsonFileInput.value = '';
  }
});

importForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = importForm.querySelector('button[type="submit"]');
  button.disabled = true;
  importError.hidden = true;
  try {
    const value = importPayload.value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const data = JSON.parse(value);
    const quiz = normalizeQuiz(data);
    if (typeof data.replacesQuizId === 'string') {
      await importQuizFiles([{ ...quiz, id: await quizId(quiz), replacesQuizId: data.replacesQuizId }], () => importDialog.open);
    } else await saveAndOpen(quiz, importDialog);
  } catch (problem) {
    importError.textContent = problem instanceof SyntaxError ? 'Phần JSON chưa hợp lệ. Hãy sao chép toàn bộ nội dung ChatGPT trả về.' : problem.message;
    importError.hidden = false;
  } finally {
    button.disabled = false;
  }
});

folderForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = folderForm.elements.folderName.value.trim();
  const error = folderForm.querySelector('#folder-error');
  if (!name || [...folders.values()].some(folder => folder.id !== editingFolder && byName.compare(folder.name, name) === 0)) {
    error.textContent = name ? 'Tên thư mục này đã được dùng.' : 'Hãy nhập tên thư mục.';
    error.hidden = false;
    return;
  }
  if (editingFolder && !folders.has(editingFolder)) {
    error.textContent = 'Thư mục này đã bị xóa.';
    error.hidden = false;
    return;
  }
  const id = editingFolder || crypto.randomUUID();
  if (!changeFolders(() => folders.set(id, { id, name }))) {
    error.textContent = 'Bộ nhớ trình duyệt không lưu được thư mục.';
    error.hidden = false;
    return;
  }
  folderDialog.close();
  if (editingFolder) {
    document.querySelector('#library-heading').textContent = name;
    notify('Đã đổi tên thư mục');
  } else notify('Đã tạo thư mục');
  updateCards();
  const tile = [...document.querySelectorAll('[data-folder-target]')].find(item => item.dataset.folderTarget === id);
  tile?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

moveForm.addEventListener('submit', event => {
  event.preventDefault();
  const destination = moveForm.elements.destination.value;
  if (destination === quizFolder(movingQuiz) || moveQuiz(movingQuiz, destination)) moveDialog.close();
  else {
    const error = moveForm.querySelector('#move-error');
    error.textContent = 'Chưa di chuyển được quiz. Hãy mở lại hộp di chuyển và thử lại.';
    error.hidden = false;
  }
});

moveDialog.addEventListener('close', () => {
  if (document.activeElement === document.body) document.querySelector('#library-heading')?.focus({ preventScroll: true });
});

function selectOption(button) {
  const menu = button.closest('.sort-menu');
  const field = menu.querySelector('input[type="hidden"]').name;
  const value = button.dataset.pickerOption;
  setPickerValue(menu, value);
  if (field === 'sortOrder') {
    const previous = sortOrder;
    sortOrder = value;
    if (!storeLibrary()) sortOrder = previous;
    updateCards();
  } else if (field === 'questionFormat') {
    copyPromptLabel.textContent = 'Sao chép câu lệnh';
  }
  menu.open = false;
  menu.querySelector('summary').focus({ preventScroll: true });
}

document.addEventListener('input', event => {
  if (event.target.matches('.search input')) {
    search = event.target.value;
    updateCards();
  } else if (event.target.matches('[data-short-answer]:not([readonly])')) {
    const { quiz, index, drafts } = attempt;
    drafts[index] = event.target.value;
    main.querySelector('[data-submit-short]').disabled = !canSubmitShort(quiz.questions[index], drafts[index], attempt.firstWrongAnswers[index]);
    updateAttempt();
  }
});

document.addEventListener('click', async event => {
  const sortMenu = document.querySelector('.sort-menu[open]');
  if (sortMenu && !sortMenu.contains(event.target)) sortMenu.open = false;
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const data = button.dataset;
  if (data.page) {
    search = '';
    go(data.page);
  } else if ('create' in data) {
    openImport();
  } else if ('pickerOption' in data) {
    selectOption(button);
  } else if ('libraryTab' in data) {
    if (activeFolder) openFolder('');
  } else if ('openFolder' in data) {
    if (activeFolder !== data.openFolder) openFolder(data.openFolder);
  } else if ('createFolder' in data) {
    openFolderEditor();
  } else if ('transfer' in data) {
    openTransfer();
  } else if ('showQr' in data) {
    showLibraryQr();
  } else if ('scanQr' in data) {
    scanLibraryQr();
  } else if ('importExistingLibrary' in data) {
    importExistingLibrary();
  } else if ('renameFolder' in data) {
    openFolderEditor(activeFolder);
  } else if ('removeFolder' in data) {
    removeFolder();
  } else if ('moveQuiz' in data) {
    openMoveDialog(data.moveQuiz);
  } else if ('pinQuiz' in data) {
    if (!getQuiz(movingQuiz)) return;
    const pinned = !quizDetails.get(movingQuiz)?.pinned;
    if (changeFolders(() => updateQuizDetails(movingQuiz, { pinned }))) {
      moveDialog.close();
      updateCards();
      notify(pinned ? 'Đã ghim quiz' : 'Đã bỏ ghim quiz');
    } else {
      const error = moveForm.querySelector('#move-error');
      error.textContent = 'Bộ nhớ trình duyệt không lưu được thay đổi.';
      error.hidden = false;
    }
  } else if ('closeLibraryDialog' in data) {
    button.closest('dialog').close();
  } else if (data.quiz) {
    const quiz = getQuiz(data.quiz);
    if (quiz) begin(quiz);
  } else if ('copyEndpoint' in data) {
    await copyWithNotice(location.origin + '/mcp');
  } else if ('copyCode' in data) {
    const source = attempt?.quiz.questions[attempt.index]?.code;
    if (!source) return;
    const copied = await copyText(source);
    if (copied && button.isConnected) button.innerHTML = icon('check', 15) + ' Đã sao chép';
    notify(copied ? 'Đã sao chép mã C++' : 'Trình duyệt không cho phép sao chép.');
  } else if ('copyJson' in data) {
    const copied = await copyText(quizPrompt(importForm.elements.questionFormat.value), importDialog);
    copyPromptLabel.textContent = copied ? 'Đã sao chép' : 'Không sao chép được';
  } else if ('pickJson' in data) {
    jsonFileInput.click();
  } else if (button.id === 'close-import') {
    importDialog.close();
  } else if ('translate' in data) {
    toggleTranslation();
  } else if ('option' in data) {
    const { quiz, index, answers, drafts } = attempt;
    if (answers[index] !== null) return;
    const question = quiz.questions[index];
    const number = Number(data.option);
    if (question.type === 'multiple') {
      const choices = drafts[index] || [];
      drafts[index] = choices.includes(number) ? choices.filter(choice => choice !== number) : [...choices, number];
      if (drafts[index].length === question.answerIndices.length) {
        submitAnswer();
        return;
      }
    } else {
      drafts[index] = number;
      submitAnswer();
      return;
    }
    for (const option of main.querySelectorAll('[data-option]')) {
      const picked = hasChoice(drafts[index], Number(option.dataset.option));
      option.classList.toggle('picked', picked);
      option.setAttribute('aria-pressed', picked);
    }
    updateAttempt();
  } else if ('submitShort' in data) {
    submitAnswer();
  } else if ('gradeReference' in data && meaningGrade?.status === 'error') {
    submitAnswer(true);
  } else if ('question' in data) {
    goToQuestion(Number(data.question));
  } else if ('results' in data && !attempt.answers.includes(null)) {
    finishAttempt();
  } else if ('reviewMissed' in data) {
    const { quiz, answers } = attempt;
    const positions = answers.map((answer, index) => isCorrectAnswer(quiz.questions[index], answer) ? null : index)
      .filter(index => index !== null);
    if (positions.length) begin({ ...quiz, questions: positions.map(index => quiz.questions[index]) },
      { restore: false, review: { parent: attempt, positions } });
  } else if ('retry' in data) {
    begin(attempt.sourceQuiz, { restore: false });
  } else if ('share' in data) {
    cancelAutoAdvance();
    openTransfer({ quiz: attempt.review?.parent.sourceQuiz || attempt.sourceQuiz });
  } else if ('remove' in data) {
    removeQuiz(attempt.quiz.id);
  } else if ('undoRemoval' in data) {
    undoRemoval?.();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.repeat && !event.isComposing && event.target.matches('[data-short-answer]:not([readonly])')) {
    event.preventDefault();
    submitAnswer();
    return;
  }
  const menu = event.target.closest('.sort-menu');
  if (menu && ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(event.key)) {
    if (!menu.open && event.key === 'Escape') return;
    event.preventDefault();
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
      return;
    }
    const options = [...menu.querySelectorAll('[data-picker-option]')];
    const current = options.indexOf(event.target);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : (current + (event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length;
    menu.open = true;
    (current === -1 && event.key.startsWith('Arrow') ? menu.querySelector('[aria-checked="true"]') : options[next])?.focus();
    return;
  }
  const button = event.target.closest('button[data-quiz]');
  if (event.key === 'Delete' && !event.repeat && button) {
    event.preventDefault();
    removeQuiz(button.dataset.quiz);
  }
});

document.addEventListener('focusout', event => {
  const menu = event.target.closest('.sort-menu[open]');
  if (menu && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && page === 'home' && !activeFolder) updateCards();
});

window.addEventListener('storage', event => {
  if (event.storageArea !== localStorage || (event.key && event.key !== storageKey)) return;
  loadStorage();
  if (page === 'home') {
    if (activeFolder && !folders.has(activeFolder)) openFolder('');
    else {
      if (activeFolder) document.querySelector('#library-heading').textContent = folders.get(activeFolder).name;
      updateCards();
    }
  }
});

function handleLocationHash() {
  if (location.hash.startsWith('#q=')) {
    importLink();
  } else if (location.hash.startsWith('#library=')) {
    const link = location.href;
    go('home');
    openTransfer({ link });
  } else {
    go('home', { clearHash: false });
  }
}

window.addEventListener('hashchange', handleLocationHash);
handleLocationHash();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Ngoại tuyến chưa sẵn sàng:', error));
}
