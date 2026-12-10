import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export type AiCodeAction =
  | 'generate'
  | 'debug'
  | 'explain'
  | 'optimize';

export interface AiAnalysisRequest {
  action: AiCodeAction;
  code: string;
  language: string;
  fileName: string;
  prompt?: string;
}

export async function analyzeStudentCode(req: AiAnalysisRequest): Promise<string> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error(
      'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
    );
  }

  const systemInstruction = `You are an expert Computer Science & IT Teaching Assistant inside the Student Academic & Code Workspace.
Provide clear, accurate, concise, and pedagogically helpful guidance tailored to college students.
When returning code, include clean fenced code blocks with the appropriate language tag.
Never include filler pleasantries.`;

  let userPrompt = '';
  switch (req.action) {
    case 'generate':
      userPrompt = `Generate clean, well-commented ${req.language || 'code'} boilerplate for file "${req.fileName}".
Requirements / Topic: ${req.prompt || 'Standard academic starter template with input/output example and unit-testable function structure.'}
If there is existing code below, build upon or adapt it cleanly:
\`\`\`${req.language}
${req.code.slice(0, 12000)}
\`\`\``;
      break;
    case 'debug':
      userPrompt = `Debug the following ${req.language} code in "${req.fileName}".
1. Identify syntax errors, edge-case bugs, or logical issues line by line.
2. Provide the corrected full code snippet.
${req.prompt ? `Student question: ${req.prompt}` : ''}

\`\`\`${req.language}
${req.code.slice(0, 12000)}
\`\`\``;
      break;
    case 'explain':
      userPrompt = `Explain the logic of this ${req.language} code in "${req.fileName}" step-by-step for an IT/CS student, including time & space complexity where applicable.
${req.prompt ? `Focus specifically on: ${req.prompt}` : ''}

\`\`\`${req.language}
${req.code.slice(0, 12000)}
\`\`\``;
      break;
    case 'optimize':
      userPrompt = `Optimize this ${req.language} code in "${req.fileName}" for clarity, algorithmic efficiency, and best practices.
1. List the specific improvements made.
2. Provide the refactored code.
${req.prompt ? `Optimization goal: ${req.prompt}` : ''}

\`\`\`${req.language}
${req.code.slice(0, 12000)}
\`\`\``;
      break;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
    },
  });

  return response.text ?? 'No analysis returned from Gemini.';
}
