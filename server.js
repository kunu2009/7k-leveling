const http = require("http");
const fs = require("fs");
const path = require("path");

const port = 4173;
const baseDir = process.cwd();

const mimeTypes = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/manifest+json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

http
  .createServer((req, res) => {
    let requestPath = req.url.split("?")[0];
    if (requestPath === "/" || requestPath === "") {
      requestPath = "/index.html";
    }

    const filePath = path.join(baseDir, decodeURIComponent(requestPath));
    if (!filePath.startsWith(baseDir)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const extension = path.extname(filePath);
      const contentType = mimeTypes[extension] || "application/octet-stream";

      res.writeHead(200, { "Content-Type": contentType });
      res.end(data);
    });
  })
  .listen(port, () => {
    console.log(`7K Leveling running at http://localhost:${port}`);
  });
