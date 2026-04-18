// api/transcribe.js
// Ses chunk'ını Claude API'ye gönderir → transkript döner

export const config = {
  api: { bodyParser: { sizeLimit: '25mb' } }
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY eksik' });

  const { audioBase64, chunkIndex = 0 } = req.body;
  if (!audioBase64) return res.status(400).json({ error: 'audioBase64 gerekli' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'audio/wav',
                data: audioBase64
              }
            },
            {
              type: 'text',
              text: 'Bu ses kaydını Türkçe olarak kelimesi kelimesine transkribe et. Yalnızca konuşulan metni yaz, başka hiçbir şey ekleme. Konuşmacıları ayırt edebiliyorsan "Konuşmacı 1:", "Konuşmacı 2:" şeklinde belirt.'
            }
          ]
        }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: `Claude hatası: ${err}` });
    }

    const data = await response.json();
    const transcript = data.content?.[0]?.text?.trim() || '';
    return res.status(200).json({ transcript, chunkIndex });

  } catch (e) {
    console.error('Transcribe error:', e);
    return res.status(500).json({ error: e.message });
  }
}
