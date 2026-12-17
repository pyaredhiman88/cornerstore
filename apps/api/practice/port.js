import http from "node:http";

// A tiny server: every request gets one line back
const server = http.createServer((req, res) => {
    res.end("Hello from Cornerstore\n");
});

const port = process.env.PORT;
server.listen(port, () => console.log(`Listening on ${port}`));
