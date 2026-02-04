
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { url } = req.query;

  if (!url || typeof url !== 'string') {
    return res.status(400).send('URL is required');
  }

  const decodedUrl = decodeURIComponent(url);

  // Cabeçalhos para enviar ao servidor IPTV
  const headers: HeadersInit = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.36',
    'Accept': '*/*'
  };

  // IMPORTANTE: Repassar o pedido de "Range" (Adiantar/Voltar) do navegador para o IPTV
  if (req.headers.range) {
    headers['Range'] = req.headers.range as string;
  }

  try {
    const response = await fetch(decodedUrl, {
      method: 'GET',
      headers: headers
    });

    if (!response.ok && response.status !== 206) {
      return res.status(response.status).send(`Upstream Error: ${response.statusText}`);
    }

    // Configurar headers CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');

    // Repassar o status exato (200 OK ou 206 Partial Content)
    res.status(response.status);

    // Repassar headers críticos para o player funcionar (seek/adiantar)
    const headersToForward = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'last-modified',
      'etag'
    ];

    headersToForward.forEach(headerName => {
      const value = response.headers.get(headerName);
      if (value) {
        res.setHeader(headerName, value);
      }
    });

    // LÓGICA DE REESCRITA PARA LIVE TV (M3U8)
    const contentType = response.headers.get('content-type');
    if (decodedUrl.includes('.m3u8') || (contentType && contentType.includes('mpegurl'))) {
      const text = await response.text();
      const baseUrl = decodedUrl.substring(0, decodedUrl.lastIndexOf('/') + 1);
      
      const rewritten = text.split('\n').map(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
           let absoluteUrl = trimmed;
           if (!trimmed.startsWith('http')) {
             try {
                absoluteUrl = new URL(trimmed, baseUrl).href;
             } catch(e) {
                return trimmed;
             }
           }
           // Apontar de volta para este proxy
           return `/api/proxy?url=${encodeURIComponent(absoluteUrl)}`;
        }
        return line;
      }).join('\n');

      return res.send(rewritten);
    }

    // LÓGICA DE STREAMING PARA VOD (MP4/MKV/TS)
    if (response.body) {
        // @ts-ignore - Conversão necessária entre Web Stream e Node Stream
        const nodeStream = Readable.fromWeb(response.body);
        await pipeline(nodeStream, res);
    } else {
        res.end();
    }

  } catch (error: any) {
    console.error('Proxy Error:', error);
    if (!res.headersSent) {
        res.status(500).send(error.message);
    }
  }
}
