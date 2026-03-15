
/**
 * Grok IdeaStudio API v2.0 Service
 * Handles video generation, image generation, and task polling.
 */

// Grok API base URL is injected by Vite at build time via `define` in vite.config.ts.
// In the browser, process.env.GROK_API_URL is replaced at build time by Vite.
// Fallback to the default Grok server IP if not defined.
const GROK_BASE_URL: string = (process as any)?.env?.GROK_API_URL || 'http://103.122.163.149:3000';

export interface GrokTaskResponse {
  success: boolean;
  taskId: string;
  code: string; // "success" | "processing" | "failed"
  msg: string;
  data: string[]; // Array of media URLs
}

export interface GrokVideoParams {
  promptText: string;
  imageUrl: string; // Base64 data URL string
  aspectRatio?: string; // "9:16" | "16:9" | "1:1" | "2:3" | "3:2"
  videoLength?: number; // 6 | 10
  resolutionName?: string; // "480p" | "720p"
}

export interface GrokImageParams {
  promptText: string;
  imageUrls: string[]; // Array of Base64 data URL strings
}

/**
 * POST /api/v2/generate-video
 * Initiates video generation from prompt + reference image.
 * Returns a taskId for polling.
 */
export const generateVideoGrok = async (params: GrokVideoParams): Promise<string> => {
  try {
    const response = await fetch(`${GROK_BASE_URL}/api/v2/generate-video`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        promptText: params.promptText,
        imageUrl: params.imageUrl,
        aspectRatio: params.aspectRatio || '16:9',
        videoLength: params.videoLength || 6,
        resolutionName: params.resolutionName || '720p',
      }),
    });

    if (!response.ok) {
      throw new Error(`Grok API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    if (!data.taskId) {
      throw new Error('Grok API không trả về taskId');
    }
    return data.taskId;
  } catch (error) {
    console.error('Error calling Grok generate-video:', error);
    throw error;
  }
};

/**
 * POST /api/v2/generate-image
 * Initiates image generation/editing from prompt + reference images.
 * Returns a taskId for polling.
 */
export const generateImageGrok = async (params: GrokImageParams): Promise<string> => {
  try {
    const response = await fetch(`${GROK_BASE_URL}/api/v2/generate-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        promptText: params.promptText,
        imageUrls: params.imageUrls,
      }),
    });

    if (!response.ok) {
      throw new Error(`Grok API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    if (!data.taskId) {
      throw new Error('Grok API không trả về taskId');
    }
    return data.taskId;
  } catch (error) {
    console.error('Error calling Grok generate-image:', error);
    throw error;
  }
};

/**
 * GET /api/v2/get-task?taskId=...
 * Checks the status of a generation task.
 */
export const getTaskStatus = async (taskId: string): Promise<GrokTaskResponse> => {
  try {
    const response = await fetch(`${GROK_BASE_URL}/api/v2/get-task?taskId=${encodeURIComponent(taskId)}`);

    if (!response.ok) {
      throw new Error(`Grok API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error polling Grok task status:', error);
    throw error;
  }
};

/**
 * Polls task status until completion or timeout.
 * @param taskId - The task ID to poll
 * @param onProgress - Callback for status updates (msg, attempt)
 * @param maxRetries - Maximum number of poll attempts (default: 120 = ~6 minutes)
 * @param intervalMs - Interval between polls in ms (default: 3000)
 * @returns The final successful GrokTaskResponse
 */
export const pollTaskUntilDone = async (
  taskId: string,
  onProgress?: (msg: string, attempt: number, totalAttempts: number) => void,
  maxRetries: number = 120,
  intervalMs: number = 3000
): Promise<GrokTaskResponse> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await getTaskStatus(taskId);

      if (result.code === 'success') {
        return result;
      }

      if (result.code === 'failed') {
        throw new Error(`Task failed: ${result.msg || 'Unknown error'}`);
      }

      // Still processing
      if (onProgress) {
        onProgress(result.msg || 'Đang xử lý...', attempt, maxRetries);
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    } catch (error: any) {
      // If it's a final error (not a transient network issue), throw
      if (error.message?.includes('Task failed')) {
        throw error;
      }
      
      // For transient errors, continue polling if we have retries left
      if (attempt === maxRetries) {
        throw new Error('Timeout: Task không hoàn thành sau thời gian chờ.');
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
  }

  throw new Error('Timeout: Task không hoàn thành sau thời gian chờ.');
};

/**
 * Full workflow: Generate video and poll until done.
 * Returns the media URL(s) on success.
 */
export const generateVideoAndPoll = async (
  params: GrokVideoParams,
  onProgress?: (msg: string, attempt: number, totalAttempts: number) => void
): Promise<string[]> => {
  const taskId = await generateVideoGrok(params);
  
  if (onProgress) {
    onProgress('Task đã được tạo, đang chờ xử lý...', 0, 120);
  }

  const result = await pollTaskUntilDone(taskId, onProgress);
  return result.data;
};

/**
 * Full workflow: Generate image and poll until done.
 * Returns the media URL(s) on success.
 */
export const generateImageAndPoll = async (
  params: GrokImageParams,
  onProgress?: (msg: string, attempt: number, totalAttempts: number) => void
): Promise<string[]> => {
  const taskId = await generateImageGrok(params);
  
  if (onProgress) {
    onProgress('Task đã được tạo, đang chờ xử lý...', 0, 120);
  }

  const result = await pollTaskUntilDone(taskId, onProgress);
  return result.data;
};
