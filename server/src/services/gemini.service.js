export function createGeminiService(gemini, model) {
  async function generate(prompt, maxOutputTokens = 700) {
    if (!gemini) {
      throw new Error("Gemini is not configured on the server.");
    }

    const result = await gemini.models.generateContent({
      model,
      contents: prompt,
      config: {
        maxOutputTokens,
        temperature: 0.3,
      },
    });

    const text = result?.text?.trim();
    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }
    return text;
  }

  return { generate };
}
