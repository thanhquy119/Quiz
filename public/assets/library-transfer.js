import { describeAnswer, normalizeQuiz, quizId, readQuizAnswer, isCorrectAnswer } from './quiz.js?v=10';

export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
const QR_CHUNK_SIZE = 1000;
export const SINGLE_QR_LIMIT = 1800;
const MAX_TRANSFER_TOKEN = Math.ceil((MAX_BACKUP_BYTES + 65536) * 4 / 3);
const MAX_QR_FRAMES = Math.ceil(MAX_TRANSFER_TOKEN / QR_CHUNK_SIZE);

export function validOrder(order, count) {
  return Array.isArray(order) && order.length === count && new Set(order).size === count
    && order.every(index => Number.isInteger(index) && index >= 0 && index < count);
}

function checkBackup(backup) {
  const data = backup?.library;
  if (backup?.format !== 'quiz-mo-library' || backup.version !== 1 || !data
      || !Array.isArray(data.quizzes) || !Array.isArray(data.folders)
      || !Array.isArray(data.quizDetails) || !Array.isArray(data.hiddenSamples)
      || !data.progress || typeof data.progress !== 'object' || Array.isArray(data.progress)) {
    throw new Error('Dữ liệu thư viện Quiz Mờ không hợp lệ.');
  }
  return backup;
}

export function parseLibraryBackup(text) {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('Tệp thư viện quá lớn.');
  try {
    return checkBackup(JSON.parse(text));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Tệp thư viện không hợp lệ.');
    throw error;
  }
}

export async function encodeLibraryTransfer(backup) {
  const blob = new Blob([JSON.stringify(checkBackup(backup))]);
  if (blob.size > MAX_BACKUP_BYTES) throw new Error('Thư viện quá lớn để chuyển.');
  const stream = blob.stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }
  const token = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (token.length > MAX_TRANSFER_TOKEN) throw new Error('Thư viện quá lớn để chuyển.');
  return token;
}

export async function decodeLibraryTransfer(value) {
  const trimmed = String(value).trim();
  const token = trimmed.includes('#library=') ? trimmed.split('#library=').at(-1) : trimmed;
  if (!token || token.length > MAX_TRANSFER_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Dữ liệu thư viện không hợp lệ.');
  }
  try {
    const bytes = Uint8Array.from(atob(token.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let text = '';
    let length = 0;
    try {
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        length += chunk.byteLength;
        if (length > MAX_BACKUP_BYTES) throw new Error('Thư viện vượt quá kích thước cho phép.');
        text += decoder.decode(chunk, { stream: true });
      }
      return parseLibraryBackup(text + decoder.decode());
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } catch (error) {
    throw new Error(error.message === 'Thư viện vượt quá kích thước cho phép.' ? error.message : 'Không đọc được dữ liệu thư viện.');
  }
}

async function transferId(token) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return Array.from(digest.subarray(0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function createLibraryFrames(backup) {
  return createFramesFromToken(await encodeLibraryTransfer(backup));
}

export async function createFramesFromToken(token) {
  const id = await transferId(token);
  if (token.length <= SINGLE_QR_LIMIT) return ['QM1:' + id + ':0:1:' + token];
  const count = Math.ceil(token.length / QR_CHUNK_SIZE);
  return Array.from({ length: count }, (_, index) =>
    'QM1:' + id + ':' + index + ':' + count + ':' + token.slice(index * QR_CHUNK_SIZE, (index + 1) * QR_CHUNK_SIZE));
}

export function parseLibraryFrame(text) {
  if (typeof text !== 'string' || text.length > SINGLE_QR_LIMIT + 60) return null;
  const match = /^QM1:([a-f0-9]{24}):(\d{1,5}):(\d{1,5}):([A-Za-z0-9_-]{1,1800})$/.exec(text);
  if (!match) return null;
  const [, id, number, total, chunk] = match;
  const index = Number(number);
  const count = Number(total);
  if (count < 1 || count > MAX_QR_FRAMES || index >= count
      || (count > 1 && chunk.length > QR_CHUNK_SIZE)
      || (index < count - 1 && chunk.length !== QR_CHUNK_SIZE)) return null;
  return { id, index, count, chunk };
}

export async function assembleLibraryFrames(id, count, chunks) {
  if (chunks.size !== count) throw new Error('Chưa quét đủ dữ liệu thư viện.');
  const token = Array.from({ length: count }, (_, index) => chunks.get(index) || '').join('');
  if (await transferId(token) !== id) throw new Error('Mã QR đọc chưa chính xác. Hãy quét lại.');
  return decodeLibraryTransfer(token);
}

const validDate = value => Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000 ? value : undefined;
const recentTime = details => Math.max(validDate(details?.lastOpenedAt) || 0, validDate(details?.lastPlayedAt) || 0);
const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true });

function normalizeProgress(value, quiz) {
  if (!value || typeof value !== 'object') return undefined;
  const count = quiz.questions.length;
  const best = Number.isInteger(value.best) && value.best >= 0 && value.best <= count ? value.best : undefined;
  if (!value.attempt || typeof value.attempt !== 'object') return { best };
  const stored = value.attempt;
  const answers = quiz.questions.map((question, index) => readQuizAnswer(question, stored.answers?.[index]));
  const drafts = quiz.questions.map((question, index) => readQuizAnswer(question, stored.drafts?.[index]));
  const firstWrongAnswers = quiz.questions.map((question, index) => question.type === 'short_answer' && answers[index] === null
    ? readQuizAnswer(question, stored.firstWrongAnswers?.[index]) : null);
  const complete = !answers.includes(null);
  const index = Number.isInteger(stored.index) && stored.index >= 0 && stored.index < count ? stored.index : 0;
  const order = validOrder(stored.order, count) ? stored.order : undefined;
  const optionOrders = quiz.questions.map((question, index) => {
    const order = stored.optionOrders?.[index];
    return validOrder(order, question.options?.length || 0) ? order : null;
  });
  const points = complete ? answers.filter((answer, index) => isCorrectAnswer(quiz.questions[index], answer)).length : undefined;
  return {
    best: Math.max(best ?? -1, points ?? -1) >= 0 ? Math.max(best ?? -1, points ?? -1) : undefined,
    attempt: { answers, drafts, firstWrongAnswers, index, done: complete && stored.done === true, order, optionOrders }
  };
}

function mergeProgress(local, incoming, quiz, incomingDetails, localDetails) {
  const before = normalizeProgress(local, quiz);
  const added = normalizeProgress(incoming, quiz);
  if (!before) return added;
  if (!added) return before;
  const beforeCount = before.attempt?.answers.filter(answer => answer !== null).length || 0;
  const addedCount = added.attempt?.answers.filter(answer => answer !== null).length || 0;
  const beforeStarted = beforeCount > 0 || before.attempt?.drafts.some(draft => draft !== null)
    || before.attempt?.firstWrongAnswers.some(answer => answer !== null);
  const addedStarted = addedCount > 0 || added.attempt?.drafts.some(draft => draft !== null)
    || added.attempt?.firstWrongAnswers.some(answer => answer !== null);
  const incomingTime = recentTime(incomingDetails);
  const localTime = recentTime(localDetails);
  const useIncoming = added.attempt && (!before.attempt
    || (addedStarted && !beforeStarted)
    || (Boolean(addedStarted) === Boolean(beforeStarted) && (incomingTime > localTime
      || (incomingTime === localTime && addedCount > beforeCount))));
  const best = Math.max(before.best ?? -1, added.best ?? -1);
  return { best: best >= 0 ? best : undefined, attempt: useIncoming ? added.attempt : before.attempt };
}

function migrateOptionProgress(oldProgress, oldQuiz, quiz) {
  const previous = normalizeProgress(oldProgress, oldQuiz);
  if (!previous?.attempt) return previous;
  const { attempt } = previous;
  const textKey = value => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const mapChoice = (question, value, index) => {
    if (value === null) return null;
    const next = quiz.questions[index];
    const target = textKey(describeAnswer(question, value));
    const correct = isCorrectAnswer(question, value);
    if (question.type === 'short_answer' && correct
        && isCorrectAnswer(question, next.options[next.answerIndex])) return next.answerIndex;
    const position = next.options.findIndex(option => textKey(option) === target);
    return position >= 0 && correct === (position === next.answerIndex) ? position : null;
  };
  return { ...previous, attempt: { ...attempt,
    answers: oldQuiz.questions.map((question, index) => mapChoice(question, attempt.answers[index], index)),
    drafts: oldQuiz.questions.map((question, index) => mapChoice(question, attempt.drafts[index], index)),
    optionOrders: oldQuiz.questions.map((question, index) =>
      JSON.stringify(question.options) === JSON.stringify(quiz.questions[index].options) ? attempt.optionOrders[index] : null)
  } };
}

export async function mergeLibraryBackup(current, backup, samples, { allowRevisions = false } = {}) {
  const incoming = checkBackup(backup).library;
  const quizzes = new Map(current.quizzes.map(quiz => [quiz.id, quiz]));
  const folders = new Map(current.folders.map(folder => [folder.id, folder]));
  const details = new Map(current.quizDetails.map(detail => [detail.id, detail]));
  const progress = new Map(Object.entries(current.progress));
  const hidden = new Set(current.hiddenSamples);
  const sampleMap = new Map(samples.map(quiz => [quiz.id, quiz]));
  const quizIds = new Map(samples.map(quiz => [quiz.id, quiz.id]));
  const folderIds = new Map();
  const importedIds = new Set();
  const incomingDetails = new Map(incoming.quizDetails.filter(detail => typeof detail?.id === 'string').map(detail => [detail.id, detail]));

  for (const folder of incoming.folders) {
    if (typeof folder?.id !== 'string' || !folder.id || folder.id.length > 128
        || typeof folder.name !== 'string' || !folder.name.trim() || folder.name.trim().length > 60) {
      throw new Error('Thư viện có thư mục không hợp lệ.');
    }
    const existing = folders.get(folder.id) || [...folders.values()].find(item => collator.compare(item.name, folder.name.trim()) === 0);
    const target = existing || { id: folder.id, name: folder.name.trim() };
    folders.set(target.id, target);
    folderIds.set(folder.id, target.id);
  }

  for (const entry of incoming.quizzes) {
    if (typeof entry?.id !== 'string' || !entry.id || entry.id.length > 128) throw new Error('Thư viện có quiz không hợp lệ.');
    const quiz = normalizeQuiz(entry);
    const baseId = await quizId(quiz);
    // Independent copies received from a share keep their own stable progress
    // during a full library sync. All other IDs still use content deduplication.
    const suffix = entry.id.startsWith(baseId + '~') ? entry.id.slice(baseId.length + 1) : '';
    const id = /^[a-f0-9]{32}$/.test(suffix) ? entry.id : baseId;
    const oldId = entry.replacesQuizId;
    const previous = allowRevisions && typeof oldId === 'string' && oldId !== id ? quizzes.get(oldId) : null;
    if (previous && previous.title === quiz.title && previous.subject === quiz.subject
        && previous.questions.length === quiz.questions.length
        && previous.questions.every((question, index) => {
          const next = quiz.questions[index];
          const number = /^OOP-\d+ · /.exec(question.prompt)?.[0];
          return number && next.prompt.startsWith(number) && question.code && next.code
            && (question.type === 'short_answer' || !question.type) && !next.type && next.options;
        })) {
      const oldDetails = details.get(oldId);
      const moved = migrateOptionProgress(progress.get(oldId), previous, quiz);
      const localDetails = details.get(id);
      const merged = mergeProgress(progress.get(id), moved, quiz, oldDetails, localDetails);
      if (merged) progress.set(id, merged);
      if (oldDetails && !localDetails) details.set(id, { ...oldDetails, id });
      quizzes.delete(oldId);
      details.delete(oldId);
      progress.delete(oldId);
    }
    quizIds.set(entry.id, id);
    importedIds.add(id);
    const existing = quizzes.get(id);
    if (!existing) quizzes.set(id, { ...quiz, id });
    else {
      try {
        const merged = normalizeQuiz({ ...existing, sourceLanguage: existing.sourceLanguage || quiz.sourceLanguage,
          questions: existing.questions.map((question, index) => ({
            ...question, hint: question.hint || quiz.questions[index]?.hint,
            vocabularyTerm: question.vocabularyTerm || quiz.questions[index]?.vocabularyTerm, vi: question.vi || quiz.questions[index]?.vi
          })) });
        quizzes.set(id, { ...merged, id });
      } catch {}
    }
  }

  for (const [sourceId, id] of quizIds) {
    const quiz = quizzes.get(id) || sampleMap.get(id);
    const source = incomingDetails.get(sourceId);
    const target = details.get(id);
    const rawProgress = Object.hasOwn(incoming.progress, sourceId) ? incoming.progress[sourceId] : undefined;
    if (!quiz || (!source && !rawProgress && !importedIds.has(id))) continue;
    const merged = mergeProgress(progress.get(id), rawProgress, quiz, source, target);
    if (merged) progress.set(id, merged);
    if (source) {
      const created = [validDate(target?.createdAt), validDate(source.createdAt)].filter(Boolean);
      details.set(id, {
        id,
        folderId: target?.folderId || folderIds.get(source.folderId) || '',
        pinned: target?.pinned === true || source.pinned === true,
        createdAt: created.length ? Math.min(...created) : undefined,
        lastOpenedAt: Math.max(validDate(target?.lastOpenedAt) || 0, validDate(source.lastOpenedAt) || 0) || undefined,
        lastPlayedAt: Math.max(validDate(target?.lastPlayedAt) || 0, validDate(source.lastPlayedAt) || 0) || undefined
      });
    }
    if (sampleMap.has(id) && (source || rawProgress)) hidden.delete(id);
  }
  for (const id of incoming.hiddenSamples) {
    if (sampleMap.has(id) && !details.has(id) && !progress.has(id)) hidden.add(id);
  }
  return {
    library: { quizzes: [...quizzes.values()], folders: [...folders.values()], quizDetails: [...details.values()],
      progress: Object.fromEntries(progress), hiddenSamples: [...hidden], sortOrder: current.sortOrder },
    quizCount: importedIds.size
  };
}
