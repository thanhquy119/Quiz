import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { encodeQuiz, normalizeQuiz, MAX_CODE_LENGTH, MAX_QUESTIONS } from '../public/assets/quiz.js';

const serverVersion = '1.5.0';
const maxRequestBytes = 200000;

function buildServer(origin) {
  const server = new McpServer(
    { name: 'quiz-mo', title: 'Quiz Mờ', version: serverVersion },
    { instructions: 'Soạn câu hỏi theo ngôn ngữ người dùng yêu cầu và gọi create_quiz. Dùng tài liệu người dùng làm nguồn. Mặc định tạo 10 câu chọn một đáp án. Khi người dùng yêu cầu, có thể phối hợp single, multiple, true_false, short_answer và dùng các trường đáp án tương ứng. Với ngoại ngữ, điền sourceLanguage và trường vi để người học xem bản dịch. Dùng short_answer cho câu điền hoặc trả lời ngắn. Khi hỏi nghĩa tiếng Việt của từ hoặc cụm từ tiếng Pháp, ghi toàn bộ lời hỏi bằng tiếng Việt, ví dụ “Cụm từ le premier jour d’école nghĩa là gì trong tiếng Việt?”. Chỉ giữ tiếng Pháp ở từ cần giải nghĩa. Ghi chính cụm tiếng Pháp vào vocabularyTerm. Thêm các cách diễn đạt tiếng Việt tương đương có thể chấp nhận vào acceptedAnswers. Với mỗi câu short_answer, tự viết hint ngắn về ngữ cảnh, loại từ hoặc quy tắc cần nhớ, không chứa đáp án hay lời giải. Quiz Mờ chỉ hiện hint sau lần sai đầu và cho sửa một lần trước khi hiện đáp án. Không cần hỏi người dùng về cách tạo hint. Trường vi của câu điền chỉ chứa bản dịch đề bài, giữ nguyên chỗ trống. Để lời giải ngắn bằng tiếng Việt trừ khi người dùng yêu cầu ngôn ngữ khác. Sau khi gọi thành công, gửi nguyên vẹn trường url dưới dạng liên kết Markdown ngắn có nhãn “Thêm quiz vào thư viện”. Giữ nguyên toàn bộ phần sau dấu #.' }
  );

  server.registerTool('create_quiz', {
    title: 'Tạo quiz trên Quiz Mờ',
    description: 'Tạo quiz tự chấm, gồm câu chọn một đáp án, chọn nhiều đáp án, đúng/sai hoặc điền đáp án. Trả về URL thêm quiz vào thư viện Quiz Mờ để người dùng tự chọn thời điểm làm bài. Với mỗi câu điền, tự thêm hint nhẹ để hiện sau lần sai đầu. Câu hỏi nghĩa từ Pháp–Việt dùng lời hỏi tiếng Việt và vocabularyTerm cho cụm tiếng Pháp. Soạn đáp án nhiễu hợp lý và giải thích ngắn gọn. Khi quiz dựa trên tài liệu, dùng nội dung tài liệu làm căn cứ.',
    inputSchema: {
      title: z.string().trim().min(1).max(100).describe('Tên hiển thị của quiz.'),
      subject: z.string().trim().max(60).optional().describe('Tên môn học hoặc chủ đề.'),
      sourceLanguage: z.string().trim().max(12).optional().describe('Mã ngôn ngữ của câu hỏi gốc, ví dụ fr, en hoặc vi.'),
      questions: z.array(z.object({
        type: z.enum(['single', 'multiple', 'true_false', 'short_answer']).optional().describe('Mặc định là single.'),
        prompt: z.string().trim().min(1).max(720).describe('Nội dung câu hỏi.'),
        code: z.string().min(1).max(MAX_CODE_LENGTH).optional().describe('Mã nguồn C++ nếu câu hỏi có code. Giữ nguyên thụt lề và xuống dòng. Viết lời hỏi trong prompt.'),
        options: z.array(z.string().trim().min(1).max(280)).min(2).max(8).optional().describe('Bắt buộc cho single và multiple. Tối đa 4 lựa chọn, riêng câu single có code tối đa 8. Với true_false có thể ghi hai nhãn Đúng, Sai. Bỏ với short_answer.'),
        answerIndex: z.number().int().min(0).max(7).optional().describe('Dành cho single. Chỉ số đáp án đúng, bắt đầu từ 0.'),
        answerIndices: z.array(z.number().int().min(0).max(3)).min(2).max(4).optional().describe('Dành cho multiple. Các chỉ số đúng, bắt đầu từ 0.'),
        answer: z.boolean().optional().describe('Dành cho true_false. true nếu mệnh đề đúng, false nếu sai.'),
        acceptedAnswers: z.array(z.string().trim().min(1).max(280)).min(1).max(8).optional().describe('Dành cho short_answer. Liệt kê các cách diễn đạt đúng hoặc đồng nghĩa trong ngôn ngữ trả lời yêu cầu.'),
        vocabularyTerm: z.string().trim().min(1).max(280).optional().describe('Dùng cho short_answer hỏi nghĩa tiếng Việt của từ vựng. Chỉ điền từ/cụm từ tiếng Pháp, ví dụ le premier jour d’école. Viết phần lời hỏi bằng tiếng Việt trong prompt.'),
        hint: z.string().trim().min(1).max(180).optional().describe('Tự viết cho mỗi short_answer. Gợi ý nhẹ về ngữ cảnh, loại từ hoặc quy tắc, cùng ngôn ngữ người học yêu cầu. Không ghi đáp án hoặc lời giải. Chỉ hiện sau lần sai đầu.'),
        explanation: z.string().trim().max(620).optional().describe('Giải thích ngắn gọn vì sao đáp án đúng.'),
        vi: z.object({
          prompt: z.string().trim().min(1).max(980),
          options: z.array(z.string().trim().min(1).max(400)).max(8).optional()
        }).optional().describe('Bản dịch tiếng Việt. Giữ thứ tự và số lượng lựa chọn. Bỏ vi.options ở câu điền và giữ nguyên chỗ trống, không điền đáp án vào bản dịch.')
      })).min(1).max(MAX_QUESTIONS)
    },
    outputSchema: {
      title: z.string(),
      questionCount: z.number().int().positive(),
      url: z.string().url()
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes: [{ type: 'noauth' }] }
  }, async (input) => {
    try {
      const quiz = normalizeQuiz(input);
      const url = new URL('/', origin);
      url.hash = 'q=' + await encodeQuiz(quiz);
      const result = { title: quiz.title, questionCount: quiz.questions.length, url: url.href };
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result
      };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });
  return server;
}

const rpcError = (status, message, code) => Response.json(
  { jsonrpc: '2.0', error: { code, message }, id: null },
  { status, headers: { 'Cache-Control': 'no-store' } }
);

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const deploymentHost = process.env.VERCEL_URL;

export async function handleMcp(request) {
  const endpoint = new URL(request.url);
  // The official endpoint always returns links on the stable production domain.
  const origin = productionHost ? 'https://' + productionHost : endpoint.origin;
  const requestOrigin = request.headers.get('origin');
  const allowedOrigins = [origin, endpoint.origin, 'https://chatgpt.com', 'https://www.chatgpt.com'];
  if (deploymentHost) allowedOrigins.push('https://' + deploymentHost);
  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    return rpcError(403, 'Origin not allowed.', -32000);
  }

  let parsedBody;
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      return rpcError(415, 'Expected JSON.', -32600);
    }
    const reader = request.body?.getReader();
    if (!reader) return rpcError(400, 'Expected JSON.', -32700);
    const chunks = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxRequestBytes) {
        await reader.cancel();
        return rpcError(413, 'Request too large.', -32600);
      }
      chunks.push(value);
    }
    try {
      parsedBody = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return rpcError(400, 'Invalid JSON.', -32700);
    }
  }

  const server = buildServer(origin);
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(request, { parsedBody });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } finally {
    await server.close();
  }
}

export default { fetch: handleMcp };
