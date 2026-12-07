import { Readable } from 'node:stream';
import { handleApiRequest } from '../backend/server.mjs';

export default {
  async fetch(request) {
    const body = Buffer.from(await request.arrayBuffer());
    if (body.length > 1024 * 1024) return Response.json({ error: 'Request body is too large.' }, { status: 413 });
    const url = new URL(request.url);
    const nodeRequest = Readable.from(body.length ? [body] : []);
    nodeRequest.method = request.method;
    nodeRequest.url = url.pathname + url.search;
    nodeRequest.headers = Object.fromEntries(request.headers.entries());

    let statusCode = 200;
    const headers = new Headers();
    let completed = false;
    let finish;
    const responseReady = new Promise((resolve) => { finish = resolve; });
    const nodeResponse = {
      headersSent: false,
      setHeader(name, value) { headers.set(name, String(value)); },
      writeHead(status, responseHeaders = {}) {
        statusCode = status;
        for (const [name, value] of Object.entries(responseHeaders)) headers.set(name, String(value));
        this.headersSent = true;
      },
      end(value = '') {
        if (completed) return;
        completed = true;
        finish(new Response(value || null, { status: statusCode, headers }));
      }
    };

    handleApiRequest(nodeRequest, nodeResponse);
    return responseReady;
  }
};
