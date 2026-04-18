// api/analyze.js
// Receives transcript → calls Claude → returns structured analysis JSON

export const config = {
  api: { bodyParser: { sizeLimit: '2mb' } }
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY ortam değişkeni eksik' });

  const { transcript, filename = 'Toplantı' } = req.body;
  if (!transcript) return res.status(400).json({ error: 'transcript gerekli' });

  const prompt = `Aşağıdaki Türkçe toplantı transkriptini analiz et. YALNIZCA aşağıdaki JSON formatında yanıt ver, başka hiçbir şey yazma, markdown kullanma:

{
  "baslik": "Toplantının kısa ve açıklayıcı başlığı (max 60 karakter)",
  "ozet": "3-5 cümlelik toplantı özeti. Temel konular, alınan kararlar ve önemli noktaları kapsa.",
  "gorevler": [
    {
      "metin": "Net ve anlaşılır görev açıklaması",
      "kim": "Sorumlu kişi veya departman adı (transkriptten çıkar, bilinmiyorsa boş bırak)",
      "son_tarih": "Belirtilen tarih veya süre (yoksa boş bırak)",
      "oncelik": "yüksek"
    }
  ],
  "kararlar": [
    "Toplantıda alınan net karar veya mutabakat"
  ],
  "katilimcilar": [
    "Transkriptten tespit edilen kişi adı"
  ],
  "konular": [
    "Toplantıda ele alınan ana konu başlığı"
  ]
}

oncelik değerleri: "yüksek", "orta", "düşük"
Tüm metinler Türkçe olsun.

TRANSKRİPT (${filename}):
${transcript.slice(0, 12000)}`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        'x-api-key':         apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        messages:   [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: `Claude hatası: ${err}` });
    }

    const data = await response.json();
    const raw  = data.content[0].text.replace(/```json|```/g, '').trim();

    try {
      const analysis = JSON.parse(raw);
      return res.status(200).json({ analysis });
    } catch {
      return res.status(200).json({ analysis: { baslik: filename, ozet: raw, gorevler: [], kararlar: [], katilimcilar: [], konular: [] } });
    }

  } catch (e) {
    console.error('Analyze error:', e);
    return res.status(500).json({ error: e.message });
  }
}
