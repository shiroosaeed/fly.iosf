// simple proxy server for Fly.io

import express from "express";

const app = express();

const TARGET_BASE = ("https://pn.bigboss.city:443").replace(/\/$/, "");

const STRIP_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
]);

app.use(async (req, res) => {
  if (!TARGET_BASE) {
    return res.status(500).send("Misconfigured: TARGET_DOMAIN is not set");
  }

  try {
    const targetUrl = TARGET_BASE + req.originalUrl;

    const headers = {};
    let clientIp = req.headers["x-real-ip"] || req.ip;

    for (const key in req.headers) {
      const k = key.toLowerCase();

      if (STRIP_HEADERS.has(k)) continue;

      headers[key] = req.headers[key];
    }

    if (clientIp) {
      headers["x-forwarded-for"] = clientIp;
    }

    const response = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : req,
    });

    res.status(response.status);

    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    const data = await response.arrayBuffer();
    res.send(Buffer.from(data));

  } catch (err) {
    console.error(err);
    res.status(502).send("Bad Gateway: Tunnel Failed");
  }
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log("Proxy running on port", port);
});