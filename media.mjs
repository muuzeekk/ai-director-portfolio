// Workers Static Assets serves whole files. Media players also request single byte ranges.
export default {
  async fetch(request, env) {
    const assetRequest = new Request(request);
    assetRequest.headers.delete('Range');
    assetRequest.headers.delete('If-Range');
    const asset = await env.ASSETS.fetch(assetRequest);
    if (asset.status !== 200) return asset;

    const headers = new Headers(asset.headers);
    headers.set('Accept-Ranges', 'bytes');
    const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '');
    const validator = request.headers.get('If-Range');
    const current = !validator || validator === headers.get('Last-Modified') ||
      (!validator.startsWith('W/') && validator === headers.get('ETag'));
    if (request.method !== 'GET' || !range || (!range[1] && !range[2]) || !current) {
      return new Response(asset.body, { headers });
    }

    const bytes = await asset.arrayBuffer();
    const size = bytes.byteLength;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end) {
      headers.set('Content-Range', 'bytes */' + size);
      headers.set('Content-Length', '0');
      return new Response(null, { status: 416, headers });
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  }
};
