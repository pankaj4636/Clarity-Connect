interface TranslationResult {
  translatedText: string;
  error?: string;
}

/**
 * Service to handle text translation using free translation APIs
 */
class TranslationService {
  // Free translation API that doesn't require authentication (free tier: 5000 chars/day)
  private apiEndpoint = "https://api.mymemory.translated.net/get";
  private cache: Record<string, string> = {};

  /**
   * Get the cache key for storing translations
   */
  private getCacheKey(
    text: string,
    sourceLang: string,
    targetLang: string
  ): string {
    return `${sourceLang}:${targetLang}:${text}`;
  }

  /**
   * Translate text from one language to another
   */
  public async translate(
    text: string,
    sourceLang: string,
    targetLang: string
  ): Promise<TranslationResult> {
    // If source and target languages are the same, return the original text
    if (sourceLang === targetLang) {
      return { translatedText: text };
    }

    // Check cache first
    const cacheKey = this.getCacheKey(text, sourceLang, targetLang);
    if (this.cache[cacheKey]) {
      return { translatedText: this.cache[cacheKey] };
    }

    // For very short texts, perform a simple translation to avoid API calls
    if (text.length <= 2) {
      return { translatedText: text };
    }

    try {
      console.log(`Translating from ${sourceLang} to ${targetLang}: "${text}"`);

      // MyMemory API
      const apiUrl = `${this.apiEndpoint}?q=${encodeURIComponent(
        text
      )}&langpair=${sourceLang}|${targetLang}`;

      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error(`API response was not ok: ${response.status}`);
      }

      const data = await response.json();

      // MyMemory reports quota/limit problems in the JSON body (e.g. status 429
      // with "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS..." as
      // translatedText). Treat any non-200 status as a failure so that warning
      // never shows up as a subtitle.
      const status = Number(data?.responseStatus);
      const translatedText: string | undefined =
        data?.responseData?.translatedText;

      if (status !== 200 || !translatedText) {
        throw new Error(
          `Translation API returned status ${data?.responseStatus}: ${
            data?.responseDetails || translatedText || "no text"
          }`
        );
      }

      // Cache the result
      this.cache[cacheKey] = translatedText;

      return { translatedText };
    } catch (error) {
      console.error("Translation error:", error);
      // Fall back to the phrase table, then to the original text
      return this.fallbackTranslate(text, sourceLang, targetLang);
    }
  }

  /**
   * Fallback translation when APIs fail
   * This is a very simple implementation for common phrases
   */
  private async fallbackTranslate(
    text: string,
    sourceLang: string,
    targetLang: string
  ): Promise<TranslationResult> {
    // Simple fallback dictionary for common phrases (just an example)
    const commonPhrases: Record<
      string,
      Record<string, Record<string, string>>
    > = {
      en: {
        hello: {
          es: "hola",
          fr: "bonjour",
          de: "hallo",
          zh: "你好",
          ja: "こんにちは",
          ru: "привет",
          ar: "مرحبا",
          hi: "नमस्ते",
        },
        "thank you": {
          es: "gracias",
          fr: "merci",
          de: "danke",
          zh: "谢谢",
          ja: "ありがとう",
          ru: "спасибо",
          ar: "شكرا",
          hi: "धन्यवाद",
        },
        bye: {
          es: "adiós",
          fr: "au revoir",
          de: "tschüss",
          zh: "再见",
          ja: "さようなら",
          ru: "пока",
          ar: "وداعا",
          hi: "अलविदा",
        },
      },
    };

    // Try to match with common phrases
    const lowerText = text.toLowerCase();

    if (
      commonPhrases[sourceLang] &&
      commonPhrases[sourceLang][lowerText] &&
      commonPhrases[sourceLang][lowerText][targetLang]
    ) {
      return {
        translatedText: commonPhrases[sourceLang][lowerText][targetLang],
      };
    }

    // If no translation is available, return the original text
    return {
      translatedText: text,
      error: "Translation service unavailable",
    };
  }

  /**
   * Clear the translation cache
   */
  public clearCache(): void {
    this.cache = {};
  }
}

export default TranslationService;
