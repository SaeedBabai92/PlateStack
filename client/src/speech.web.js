// Only use a local language model. Never send a food query to a speech service.
export async function canListen(locale) {
  try {
    const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
    if (!Recognition?.available || !('processLocally' in new Recognition())) return false;
    const status = await Recognition.available({ langs: [locale], processLocally: true });
    return status === 'available';
  } catch {
    // Some browsers expose the API but block the local language check.
    return false;
  }
}

export function listen(locale, signal) {
  return new Promise((resolve, reject) => {
    const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
    if (!Recognition) return reject(new Error('ERR_UNAVAILABLE'));
    const speech = new Recognition();
    if (!('processLocally' in speech)) return reject(new Error('ERR_UNAVAILABLE'));
    speech.processLocally = true;
    if (!speech.processLocally) return reject(new Error('ERR_UNAVAILABLE'));
    speech.lang = locale;
    speech.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript?.trim();
      if (text) resolve(text);
      else reject(new Error('ERR_SPEECH'));
    };
    speech.onerror = ({ error }) => {
      if (error === 'not-allowed') reject(new Error('ERR_PERMISSION'));
      else if (['language-not-supported', 'service-not-allowed'].includes(error)) {
        reject(new Error('ERR_UNAVAILABLE'));
      } else reject(new Error('ERR_SPEECH'));
    };
    speech.onend = () => reject(new Error('ERR_SPEECH'));
    signal.addEventListener('abort', () => {
      reject(new Error('ERR_CANCELLED'));
      speech.abort();
    }, { once: true });
    speech.start();
  });
}
