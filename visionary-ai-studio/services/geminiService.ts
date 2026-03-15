
import { GoogleGenAI, Modality, type GenerateContentResponse } from "@google/genai";
import { AspectRatio, Character, ScriptStructure, VideoScene } from "../types";

// Ensure API Key is present
if (!process.env.API_KEY) {
  console.error("Missing API_KEY environment variable.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

/**
 * Helper to extract MIME type and clean base64 data from a Data URL.
 */
const processBase64Image = (base64String: string) => {
  const match = base64String.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
  const mimeType = match ? match[1] : 'image/jpeg';
  const data = base64String.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
  return { mimeType, data };
};

/**
 * Helper to parse JSON response from Gemini, handling potential markdown code blocks and nested objects.
 */
const parseJSONResponse = (text: string): { en: string; vn: string } => {
  try {
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanText);

    const formatValue = (val: any): string => {
      if (typeof val === 'string') return val;
      if (typeof val === 'object' && val !== null) {
        return Object.entries(val).map(([k, v]) => `${k}: ${v}`).join('\n');
      }
      return "";
    };

    const enVal = parsed.en || parsed.english;
    const vnVal = parsed.vn || parsed.vietnamese;

    if (enVal || vnVal) {
      return {
        en: formatValue(enVal),
        vn: formatValue(vnVal)
      };
    }

    if (typeof parsed === 'object' && parsed !== null) {
        return {
            en: formatValue(parsed),
            vn: ""
        };
    }

    return { en: String(parsed), vn: "" };
  } catch (e) {
    console.error("Failed to parse JSON response:", text);
    return { en: text, vn: "" };
  }
};

/**
 * Analyzes a character reference image to extract physical details in EN and VN.
 */
export const analyzeCharacterFeatures = async (base64Image: string): Promise<{ en: string; vn: string }> => {
  try {
    const { mimeType, data } = processBase64Image(base64Image);

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: data
            }
          },
          { text: `Describe the physical appearance of the character in this image in extreme detail (hair, eyes, clothing, accessories, face shape, distinct features). 
          
          Output valid JSON ONLY with two distinct keys:
          {
            "en": "Write the description in English here.",
            "vn": "Translate the exact description above into Vietnamese here (MANDATORY)."
          }` }
        ]
      },
      config: {
        responseMimeType: 'application/json'
      }
    });
    return parseJSONResponse(response.text || "{}");
  } catch (error) {
    console.error("Error analyzing character:", error);
    throw error;
  }
};

/**
 * Refines a raw text description of a character into a optimized visual prompt in EN and VN.
 */
export const refineCharacterDescription = async (description: string): Promise<{ en: string; vn: string }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Refine the following character description into a precise, highly detailed physical description suitable for an image generation prompt. Focus ONLY on visual traits.
      
      User Description: "${description}"
      
      Output valid JSON ONLY with two distinct keys:
      {
        "en": "Refined description in English",
        "vn": "Refined description translated into Vietnamese (MANDATORY)"
      }`,
      config: {
        responseMimeType: 'application/json'
      }
    });
    return parseJSONResponse(response.text || "{}");
  } catch (error) {
    console.error("Error refining character description:", error);
    throw error;
  }
};

/**
 * Modifies an existing character description based on user instructions, returns updated EN and VN.
 */
export const refineCharacterDescriptionWithInstruction = async (currentDescriptionEn: string, instruction: string): Promise<{ en: string; vn: string }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Current Character Description (English): "${currentDescriptionEn}"
      
      User Modification Instruction: "${instruction}"
      
      Task: Rewrite the description to incorporate the instruction. Ensure the result remains a detailed PHYSICAL description.
      
      Output valid JSON ONLY:
      {
        "en": "Updated English description",
        "vn": "Updated Vietnamese description (MANDATORY)"
      }`,
      config: {
        responseMimeType: 'application/json'
      }
    });
    return parseJSONResponse(response.text || "{}");
  } catch (error) {
    console.error("Error refining character description with instruction:", error);
    throw error;
  }
};

/**
 * Generates a detailed image generation prompt in EN and VN from a raw user idea and multiple character descriptions.
 */
export const generatePromptFromIdea = async (idea: string, characters: Character[] = []): Promise<{ en: string; vn: string }> => {
  try {
    let contentPrompt = `Create a highly detailed image generation prompt based on this idea: "${idea}".
    
    STRUCTURE REQUIRED (for both languages):
    1. Character Details (Include locked character descriptions verbatim)
    2. Action
    3. Setting
    4. Camera Angle
    5. Style (Must be: Live action, Cinematic 8K)

    ---
    INPUT DATA:
    `;

    if (characters.length > 0) {
      contentPrompt += `\nLOCKED CHARACTERS (Insert these verbatim into Section 1):\n`;
      characters.forEach((char, index) => {
        contentPrompt += `Character ${index + 1} Name: "${char.name}"\n`;
        contentPrompt += `Description (EN): "${char.description}"\n`;
        contentPrompt += `Description (VN): "${char.descriptionVn}"\n---\n`;
      });
    } else {
        contentPrompt += `\nNo specific characters locked. Generate generic characters based on the idea.\n`;
    }

    contentPrompt += `\nUSER IDEA: "${idea}"`;
    contentPrompt += `\n\nOutput valid JSON ONLY with keys "en" and "vn". Ensure the Vietnamese version is a high-quality translation of the English prompt, keeping the same 5-section structure.`;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: contentPrompt,
      config: {
        responseMimeType: 'application/json',
        systemInstruction: "You are an expert prompt engineer. Output JSON only. Ensure Section 5 is always 'Live action, Cinematic 8K'. Include character names in Section 1.",
      }
    });
    return parseJSONResponse(response.text || "{}");
  } catch (error) {
    console.error("Error generating prompt:", error);
    throw error;
  }
};

/**
 * Refines an existing prompt based on user instructions, returns updated EN and VN.
 */
export const refinePrompt = async (currentPromptEn: string, instruction: string): Promise<{ en: string; vn: string }> => {
  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Current Prompt (EN): "${currentPromptEn}"
      User Instruction: "${instruction}"
      
      Rewrite the prompt to incorporate the User Instruction while maintaining the strict 5-section structure.
      
      Output valid JSON ONLY:
      {
        "en": "Updated English prompt",
        "vn": "Updated Vietnamese prompt"
      }`,
      config: {
        responseMimeType: 'application/json'
      }
    });
    return parseJSONResponse(response.text || "{}");
  } catch (error) {
    console.error("Error refining prompt:", error);
    throw error;
  }
};

/**
 * Translates text between English and Vietnamese.
 */
export const translateText = async (text: string, targetLanguage: 'Vietnamese' | 'English'): Promise<string> => {
  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Translate the following text to ${targetLanguage}. Maintain the structure and descriptive tone. Output ONLY the translated text:\n\n${text}`,
    });
    return response.text || text;
  } catch (error) {
    console.error("Error translating text:", error);
    return text;
  }
};

const getAspectRatioDescription = (ratio: AspectRatio): string => {
  switch (ratio) {
    case AspectRatio.PORTRAIT_9_16: return "Vertical Portrait image (9:16 aspect ratio). Tall and narrow dimensions.";
    case AspectRatio.PORTRAIT_3_4: return "Vertical Portrait image (3:4 aspect ratio).";
    case AspectRatio.LANDSCAPE_16_9: return "Wide Landscape image (16:9 aspect ratio). Cinematic widescreen.";
    case AspectRatio.LANDSCAPE_4_3: return "Landscape image (4:3 aspect ratio).";
    case AspectRatio.SQUARE:
    default: return "Square image (1:1 aspect ratio).";
  }
};

/**
 * Generates an image using either Imagen 4 (Text-to-Image) or Gemini 2.5 Flash Image (Multimodal).
 */
export const generateImage = async (
  prompt: string, 
  aspectRatio: AspectRatio, 
  references: { name: string, image: string }[] = []
): Promise<string> => {
  try {
    if (references.length > 0) {
      const parts: any[] = [];
      references.forEach(ref => {
        const { mimeType, data } = processBase64Image(ref.image);
        parts.push({ text: `Reference image for character "${ref.name}":` });
        parts.push({ inlineData: { mimeType: mimeType, data: data } });
      });
      const ratioInstruction = getAspectRatioDescription(aspectRatio);
      parts.push({ text: `Generate an image based on the following prompt, using the reference images above for character appearance.\n\nFORMAT REQUIREMENT: ${ratioInstruction}\n\nPROMPT:\n${prompt}` });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts },
        config: {
          responseModalities: [Modality.IMAGE],
          imageConfig: { aspectRatio: aspectRatio }
        },
      });

      const resultParts = response.candidates?.[0]?.content?.parts;
      if (resultParts) {
        for (const part of resultParts) {
          if (part.inlineData?.data) return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      throw new Error("No image returned from Gemini 2.5 Flash Image");
    }

    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: prompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: aspectRatio,
      },
    });

    const base64ImageBytes = response.generatedImages?.[0]?.image?.imageBytes;
    if (!base64ImageBytes) throw new Error("No image generated");
    return `data:image/jpeg;base64,${base64ImageBytes}`;
  } catch (error) {
    console.error("Error generating image:", error);
    throw error;
  }
};

/**
 * Generates a rough sketch using Imagen 4.
 */
export const generatePoseSketch = async (description: string): Promise<string> => {
  try {
    const analysisResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Analyze this user input for a pose sketch request: "${description}".
        
        TASK: Rewrite this into a SINGLE, PRECISE instruction for an image generator focusing on POSE and PROPORTIONS.
        COLOR CODING: If colors specified for figures, include them.
        OUTPUT: A single detailed paragraph.`
    });
    
    const refinedDescription = analysisResponse.text || description;

    const sketchPrompt = `
      rough sketch of ${refinedDescription}.
      art style: anatomical mannequin, drawing dummy, wireframe body base, construction lines only.
      style: colored pencil sketch on white paper.
      CRITICAL: Featureless faces, no hair, no clothes. Clean white paper background.
    `;

    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: sketchPrompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: '1:1',
      },
    });

    const base64ImageBytes = response.generatedImages?.[0]?.image?.imageBytes;
    if (!base64ImageBytes) throw new Error("No sketch generated");
    return `data:image/jpeg;base64,${base64ImageBytes}`;
  } catch (error) {
    console.error("Error generating pose sketch:", error);
    throw error;
  }
};

/**
 * Edits an image using Gemini 3 Pro with custom key and Fallback.
 */
export const editImageWithCustomKey = async (apiKey: string, base64Image: string, editInstruction: string): Promise<string> => {
  const cleanKey = apiKey.trim();
  const customAi = new GoogleGenAI({ apiKey: cleanKey });
  const { mimeType, data } = processBase64Image(base64Image);

  const performEdit = async (modelName: string) => {
    return await customAi.models.generateContent({
      model: modelName, 
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          { text: `TASK: Edit this image based on the instruction. Output ONLY the edited image.\nINSTRUCTION: ${editInstruction}` },
        ],
      },
      config: { responseModalities: [Modality.IMAGE] },
    });
  };

  try {
    const response = await performEdit('gemini-3-pro-image-preview');
    const candidate = response.candidates?.[0];
    
    if (candidate?.finishReason === 'SAFETY') throw new Error("Yêu cầu bị chặn bởi bộ lọc an toàn của Google.");

    const parts = candidate?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData?.data) return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("Không tìm thấy dữ liệu ảnh trong phản hồi.");
  } catch (error: any) {
    console.warn("Gemini 3 Pro failed, trying fallback...", error);
    if (error.message?.includes('403') || error.message?.includes('404') || error.message?.includes('PERMISSION_DENIED')) {
      try {
        const fallbackResponse = await performEdit('gemini-2.5-flash-image');
        const candidate = fallbackResponse.candidates?.[0];
        if (candidate?.finishReason === 'SAFETY') throw new Error("Dự phòng: Yêu cầu bị chặn do an toàn.");
        const parts = candidate?.content?.parts;
        if (parts) {
            for (const part of parts) {
                if (part.inlineData?.data) return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
      } catch (fallbackError) {
        throw new Error("Cả model Pro và Flash đều không thể chỉnh sửa ảnh này.");
      }
    }
    throw error;
  }
};

/**
 * Edits an image using Gemini 2.5 Flash Image with robust parsing.
 */
export const editImage = async (base64Image: string, editInstruction: string): Promise<string> => {
  try {
    const { mimeType, data } = processBase64Image(base64Image);

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          { text: `TASK: Edit this image. Output ONLY the edited image.\nINSTRUCTION: ${editInstruction}` },
        ],
      },
      config: { responseModalities: [Modality.IMAGE] },
    });

    const candidate = response.candidates?.[0];
    if (candidate?.finishReason === 'SAFETY') {
        throw new Error("Chỉnh sửa bị chặn do vi phạm quy tắc an toàn (hoặc AI nhầm lẫn). Hãy thử mô tả khác.");
    }

    const parts = candidate?.content?.parts;
    if (parts) {
        for (const part of parts) {
            if (part.inlineData?.data) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
    }
    
    console.error("Debug Response:", JSON.stringify(response, null, 2));
    throw new Error("AI không trả về ảnh. Có thể nó đã trả về văn bản thay vì thực hiện chỉnh sửa.");
  } catch (error) {
    console.error("Error editing image:", error);
    throw error;
  }
};

/**
 * Analyzes an image.
 */
export const analyzeImage = async (base64Image: string, prompt: string): Promise<string> => {
  try {
    const { mimeType, data } = processBase64Image(base64Image);
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          { text: prompt || "Analyze this image in detail." }
        ]
      }
    });
    return response.text || "Could not analyze image.";
  } catch (error) {
    console.error("Error analyzing image:", error);
    throw error;
  }
};

/**
 * Generates script outline.
 */
export const generateScriptOutline = async (idea: string, duration?: string, characterContext?: string): Promise<ScriptStructure> => {
  try {
    const durationPrompt = duration ? `Target Video Duration: ${duration} minutes.` : "";
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Create a creative script outline based on this idea: "${idea}". ${durationPrompt} ${characterContext}
      Output valid JSON ONLY with keys: title, titleVn, opening, openingVn, body, bodyVn, conclusion, conclusionVn`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    console.error("Error generating script:", error);
    throw error;
  }
};

/**
 * Refines script.
 */
export const refineScript = async (currentScript: ScriptStructure, instruction: string): Promise<ScriptStructure> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Current Script: ${JSON.stringify(currentScript)}. Instruction: ${instruction}. Rewrite to incorporate instruction. Output JSON.`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    console.error("Error refining script:", error);
    throw error;
  }
};

/**
 * Generates video scenes.
 */
export const generateVideoScenes = async (script: ScriptStructure, characters: Character[] = [], durationMinutes: number = 1): Promise<VideoScene[]> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Break script into scenes for ${durationMinutes} min video. Output JSON Array of objects with: sceneNumber, visualDescriptionVn, strictPromptEn, strictPromptVn.`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    console.error("Error generating scenes:", error);
    throw error;
  }
};

/**
 * Generates a new video scene based on a user's idea.
 */
export const generateSceneFromIdea = async (
  idea: string, 
  sceneIndex: number,
  previousScene: VideoScene | null, 
  characters: Character[] = [],
  manualCharacterContext: string = ""
): Promise<VideoScene> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Idea: ${idea}. Previous: ${previousScene?.strictPromptEn}. Create scene prompt. Output JSON.`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};

/**
 * Predicts preceding scene.
 */
export const predictPrecedingScene = async (
  targetScene: VideoScene, 
  characters: Character[] = [],
  manualCharacterContext: string = ""
): Promise<VideoScene> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Target: ${targetScene.strictPromptEn}. Predict preceding scene. Output JSON.`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};

/**
 * Generates scene from image.
 */
export const generateSceneFromImage = async (
  base64Image: string,
  idea: string, 
  sceneIndex: number,
  previousScene: VideoScene | null,
  characters: Character[] = [],
  manualCharacterContext: string = ""
): Promise<VideoScene> => {
  try {
    const { mimeType, data } = processBase64Image(base64Image);
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          { text: `Idea: ${idea}. Create scene prompt based on image. Output JSON.` }
        ]
      },
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};

/**
 * Refines video scene.
 */
export const refineVideoScene = async (currentScene: VideoScene, instruction: string, characters: Character[] = [], manualCharacterContext: string = ""): Promise<VideoScene> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Current Scene: ${JSON.stringify(currentScene)}. Instruction: ${instruction}. Refine scene. Output JSON.`,
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};

/**
 * Generates transition prompt.
 */
export const generateTransitionPrompt = async (
  imageStart: string | null,
  imageEnd: string | null,
  characters: Character[] = [],
  script: ScriptStructure | null = null,
  userIdea: string = "",
  previousContextPrompt: string = ""
): Promise<{ visualDescriptionVn: string; strictPromptEn: string; strictPromptVn: string }> => {
  try {
    const parts: any[] = [];
    if (imageStart) {
        const { mimeType, data } = processBase64Image(imageStart);
        parts.push({ inlineData: { mimeType, data } });
    }
    if (imageEnd) {
        const { mimeType, data } = processBase64Image(imageEnd);
        parts.push({ inlineData: { mimeType, data } });
    }
    parts.push({ text: `Create video transition prompt. Idea: ${userIdea}. Output JSON.` });

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: { parts },
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};

/**
 * Generates next creative scene.
 */
export const generateNextCreativeScene = async (
  previousPrompts: string[],
  userInstruction: string,
  refImage: string | null,
  characters: Character[] = [],
  script: ScriptStructure | null = null
): Promise<{ visualDescriptionVn: string; strictPromptEn: string; strictPromptVn: string }> => {
  try {
    const parts: any[] = [];
    if (refImage) {
        const { mimeType, data } = processBase64Image(refImage);
        parts.push({ inlineData: { mimeType, data } });
    }
    parts.push({ text: `Create next scene prompt. History: ${previousPrompts.join('\n')}. Instruction: ${userInstruction}. Output JSON.` });

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: { parts },
      config: { responseMimeType: 'application/json' }
    });
    return JSON.parse(response.text.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (error) {
    throw error;
  }
};
