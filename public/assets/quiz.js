export const MAX_QUESTIONS = 30;
export const MAX_TOKEN_LENGTH = 48000;
export const MAX_QUIZ_BYTES = 160000;
export const MAX_CODE_LENGTH = 12000;
export const questionFormats = {
  single: 'Một đáp án',
  multiple: 'Nhiều đáp án',
  true_false: 'Đúng / Sai',
  short_answer: 'Điền đáp án'
};

const truthLabels = {
  fr: ['Vrai', 'Faux'], en: ['True', 'False'], vi: ['Đúng', 'Sai'],
  es: ['Verdadero', 'Falso'], de: ['Richtig', 'Falsch'], it: ['Vero', 'Falso'],
  ja: ['正しい', '誤り'], ko: ['맞음', '틀림'], zh: ['正确', '错误']
};
const cleanAnswer = value => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const validIndex = (value, count) => Number.isInteger(value) && value >= 0 && value < count;

export function correctChoices(question) {
  if (question.type === 'multiple') return question.answerIndices;
  if (question.type === 'true_false') return [question.answer ? 0 : 1];
  return [question.answerIndex];
}

export function vietnameseVocabularyTerm(question) {
  if (question.type !== 'short_answer') return '';
  if (question.vocabularyTerm) return question.vocabularyTerm;
  const prompt = question.prompt.trim();
  const french = /^(?:que signifie|que veut dire|comment (?:dire|traduire)|quelle est la (?:signification|traduction) de|quel est le sens de)\s+(.+?)\s+en vietnamien\s*[?.!]*$/iu.exec(prompt);
  const vietnamese = /^(?:từ(?:\/cụm từ)?\s+|cụm từ\s+)?[«“"](.+?)[»”"]\s+(?:có\s+)?nghĩa (?:là gì(?: trong tiếng việt)?|tiếng việt là gì)\s*\??$/iu.exec(prompt);
  const plainVietnamese = /^(?:từ|cụm từ)\s+(.+?)\s+(?:có\s+)?nghĩa là gì trong tiếng việt\s*\??$/iu.exec(prompt);
  const term = french?.[1] || vietnamese?.[1] || plainVietnamese?.[1] || '';
  const quoted = /^(?:le mot |l['’]expression )?[«“"]\s*(.+?)\s*[»”"]$/iu.exec(term);
  return (quoted?.[1] || term).trim();
}

function vietnameseMeaning(value, term) {
  let text = cleanAnswer(value).replace(/^[«“"(\s]+|[»”"\s.!?。]+$/gu, '').trim();
  if (/^(?:ngày đầu(?: tiên)? (?:đi học|đến trường))$/u.test(text)) return 'ngày đầu đi học';
  if (/curriculum vitae|\bcv\b/iu.test(term)) {
    text = text.replace(/\s*\(\s*cv(?:\)|0)?\s*$/iu, '').trim();
    if (/^(?:cv|(?:bản )?(?:sơ yếu )?lý lịch (?:nghề nghiệp|công việc|xin việc))$/u.test(text)) return 'cv';
  }
  return text;
}

export function readQuizAnswer(question, value) {
  if (question.type === 'short_answer') {
    const equivalent = value?.equivalent === true && Boolean(vietnameseVocabularyTerm(question));
    const text = equivalent ? value.text : value;
    if (typeof text !== 'string' || !text.trim() || text.length > 280) return null;
    return equivalent ? { text, equivalent: true } : text;
  }
  const count = question.options?.length || 0;
  if (question.type === 'multiple') {
    if (!Array.isArray(value) || !value.length || !value.every(index => validIndex(index, count))) return null;
    return [...new Set(value)].sort((a, b) => a - b);
  }
  return validIndex(value, count) ? value : null;
}

export function isCorrectAnswer(question, value) {
  if (value === null || value === undefined) return false;
  if (question.type === 'short_answer') {
    const answer = readQuizAnswer(question, value);
    if (answer === null) return false;
    if (typeof answer === 'object') return true;
    const term = vietnameseVocabularyTerm(question);
    const comparable = term ? vietnameseMeaning(answer, term) : cleanAnswer(answer);
    return Boolean(comparable) && question.acceptedAnswers.some(expected =>
      comparable === (term ? vietnameseMeaning(expected, term) : cleanAnswer(expected)));
  }
  const expected = correctChoices(question);
  return Array.isArray(value) ? value.length === expected.length && expected.every(index => value.includes(index)) : value === expected[0];
}

function hintWords(text) {
  return ' ' + (cleanAnswer(text).match(/[\p{L}\p{M}\p{N}]+/gu) || []).join(' ') + ' ';
}

export function shortAnswerHint(question) {
  if (question.hint) return question.hint;
  const answer = question.acceptedAnswers[0];
  const count = answer.split(/\s+/u).length;
  if (count > 1) return 'Một cách trả lời có ' + count + ' từ.';
  const letters = Array.from(answer.normalize('NFC'));
  if (letters.length >= 4 && /^\p{L}$/u.test(letters[0])) {
    return 'Một đáp án bắt đầu bằng chữ “' + letters[0] + '”.';
  }
  return 'Đáp án ngắn. Em thử đọc lại đề và kiểm tra cách viết.';
}

export function describeAnswer(question, value) {
  if (question.type === 'short_answer') return typeof value === 'string' ? value : value?.text ?? '';
  return (Array.isArray(value) ? value : [value]).map(index => question.options[index]).filter(Boolean).join(' · ');
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function normalizeQuiz(input) {
  const field = (value, max, label, required = true) => {
    const clean = typeof value === 'string' ? value.trim() : '';
    if ((required && !clean) || clean.length > max) {
      throw new Error(label + ' cần có nội dung hợp lệ (tối đa ' + max + ' ký tự).');
    }
    return clean;
  };
  if (!input || !Array.isArray(input.questions)
      || input.questions.length < 1 || input.questions.length > MAX_QUESTIONS) {
    throw new Error('Mỗi quiz cần có từ 1 đến ' + MAX_QUESTIONS + ' câu hỏi.');
  }
  const sourceLanguage = typeof input.sourceLanguage === 'string' ? input.sourceLanguage.trim().toLowerCase() : '';
  const quiz = {
    version: 1,
    title: field(input.title, 100, 'Tên quiz'),
    subject: field(input.subject, 60, 'Môn học', false),
    questions: input.questions.map((question, index) => {
      const label = 'Câu ' + (index + 1);
      const type = question?.type ?? 'single';
      if (!question || !Object.hasOwn(questionFormats, type)) throw new Error(label + ' có dạng câu hỏi không hợp lệ.');
      const prompt = field(question.prompt, 720, label);
      const explanation = field(question.explanation, 620, 'Giải thích', false);
      const original = type === 'single' ? { prompt } : { type, prompt };
      if (question.code != null) {
        if (typeof question.code !== 'string' || !question.code.trim() || question.code.length > MAX_CODE_LENGTH) {
          throw new Error(label + ' cần có đoạn mã hợp lệ (tối đa ' + MAX_CODE_LENGTH + ' ký tự).');
        }
        original.code = question.code.replace(/\r\n?/g, '\n');
      }
      if (type === 'short_answer') {
        if (!Array.isArray(question.acceptedAnswers) || !question.acceptedAnswers.length || question.acceptedAnswers.length > 8) {
          throw new Error(label + ' cần từ 1 đến 8 đáp án được chấp nhận.');
        }
        original.acceptedAnswers = [...new Map(question.acceptedAnswers.map(answer => {
          const text = field(answer, 280, 'Đáp án điền');
          return [cleanAnswer(text), text];
        })).values()];
        const vocabularyTerm = field(question.vocabularyTerm, 280, 'Từ vựng', false);
        if (vocabularyTerm) original.vocabularyTerm = vocabularyTerm;
        const hint = field(question.hint, 180, 'Gợi ý', false);
        if (hint && !original.acceptedAnswers.some(answer => hintWords(hint).includes(hintWords(answer)))) {
          original.hint = hint;
        }
      } else {
        const choices = type === 'true_false' && question.options == null
          ? truthLabels[sourceLanguage.split('-')[0]] || truthLabels.vi : question.options;
        const maxChoices = original.code && type === 'single' ? 8 : 4;
        if (!Array.isArray(choices) || choices.length < 2 || choices.length > maxChoices || (type === 'true_false' && choices.length !== 2)) {
          throw new Error(label + ' có số lựa chọn không hợp lệ.');
        }
        const options = choices.map(option => field(option, 280, 'Lựa chọn'));
        if (new Set(options.map(option => option.toLowerCase())).size !== options.length) {
          throw new Error(label + ' có lựa chọn trùng nhau.');
        }
        original.options = options;
        if (type === 'multiple') {
          const indices = question.answerIndices;
          if (!Array.isArray(indices) || indices.length < 2 || indices.length > options.length
              || new Set(indices).size !== indices.length || !indices.every(value => validIndex(value, options.length))) {
            throw new Error(label + ' cần ít nhất hai chỉ số đáp án đúng khác nhau.');
          }
          original.answerIndices = [...indices].sort((a, b) => a - b);
        } else if (type === 'true_false') {
          if (typeof question.answer !== 'boolean') throw new Error(label + ' cần đáp án true hoặc false.');
          original.answer = question.answer;
        } else {
          if (!validIndex(question.answerIndex, options.length)) throw new Error(label + ' cần chỉ số đáp án đúng.');
          original.answerIndex = question.answerIndex;
        }
      }
      original.explanation = explanation;
      if (question.vi != null) {
        const translations = question.vi.options ?? (type === 'short_answer' ? [] : null);
        if (!Array.isArray(translations) || translations.length !== (original.options?.length ?? 0)) {
          throw new Error(label + ' cần một bản dịch cho mỗi lựa chọn.');
        }
        original.vi = {
          prompt: field(question.vi.prompt, 980, 'Bản dịch câu hỏi'),
          options: translations.map(option => field(option, 400, 'Bản dịch lựa chọn'))
        };
      }
      return original;
    })
  };
  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(sourceLanguage)) quiz.sourceLanguage = sourceLanguage;
  const bytes = new TextEncoder().encode(JSON.stringify(quiz));
  if (bytes.length > MAX_QUIZ_BYTES) throw new Error('Quiz quá dài. Hãy rút gọn câu hỏi hoặc tách thành hai quiz.');
  return quiz;
}

export async function encodeQuiz(quiz) {
  const stream = new Blob([JSON.stringify(normalizeQuiz(quiz))]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const token = base64url(bytes);
  if (token.length > MAX_TOKEN_LENGTH) throw new Error('Quiz quá dài để chia sẻ qua link.');
  return token;
}

export async function decodeQuiz(token) {
  if (!token || token.length > MAX_TOKEN_LENGTH || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Link quiz không hợp lệ.');
  }
  const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let json = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_QUIZ_BYTES) throw new Error('Quiz vượt quá kích thước cho phép.');
      json += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  const quiz = JSON.parse(json + decoder.decode());
  if (quiz?.version !== 1) throw new Error('Phiên bản quiz không được hỗ trợ.');
  return normalizeQuiz(quiz);
}

export async function quizId(quiz) {
  // Translations and retry hints can be added without changing the saved identity.
  const { sourceLanguage, questions, ...content } = normalizeQuiz(quiz);
  const original = { ...content, questions: questions.map(({ vi, hint, vocabularyTerm, ...question }) => question) };
  const bytes = new TextEncoder().encode(JSON.stringify(original));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return base64url(digest.subarray(0, 12));
}
